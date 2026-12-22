import "server-only";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import type { Result } from "@/lib/types";
import { isLocalRequest } from "@/lib/local-request";

/** An error whose message is written for the person using the app. Anything else shows a generic message. */
export class UserError extends Error { override name = "UserError"; }

/** By name, because an error from the background refresh comes from a copy of this file bundled apart. */
export const isUserError = (error: unknown): error is Error => error instanceof Error && error.name === "UserError";

/** Every server action goes through here: local requests only, plain errors, screens refreshed after a write. */
export async function act<T = undefined>(work: () => Promise<T>, { refresh = true } = {}): Promise<Result<T>> {
  const h = await headers();
  if (!isLocalRequest({ host: h.get("host"), origin: h.get("origin"), write: true })) return { ok: false, error: "This app only accepts requests from this Mac." };
  try {
    const data = await work();
    if (refresh) revalidatePath("/", "layout");
    return { ok: true, data };
  } catch (error) {
    if (isUserError(error)) return { ok: false, error: error.message };
    console.error(error);
    return { ok: false, error: "Something went wrong. Nothing was sent. Try again." };
  }
}
