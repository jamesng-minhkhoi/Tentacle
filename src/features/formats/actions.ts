"use server";
import type { Result } from "@/lib/types";
import { act, UserError } from "@/server/action";
import { setFormatRemoved } from "@/server/db/create";

export async function removeFormat(id: string, removed: boolean): Promise<Result> {
  return act(async () => {
    if (typeof id !== "string" || typeof removed !== "boolean") throw new UserError("That format doesn't exist.");
    await setFormatRemoved(id, removed);
    return undefined;
  });
}
