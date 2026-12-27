"use server";
import { headers } from "next/headers";
import type { FixDraft } from "@/lib/search";
import { cameThrough } from "@/server/access";
import { act, UserError } from "@/server/action";
import { getProduct } from "@/server/db/products";
import { applyDraft, compareLlms, connectApple, connectCloudflare, markFix, openDraft, refreshSearch, startGoogle, undoDraft } from "@/server/search";

async function known(productId: string) {
  const product = typeof productId === "string" ? await getProduct(productId) : null;
  if (!product) throw new UserError("That product isn't here anymore.");
  return product;
}
const words = (values: unknown[], max: number) => {
  if (!values.every((v) => typeof v === "string" && v.length <= max)) throw new UserError("That text is too long.");
};

/** Returns Google's page to open. `bucket` is only given for an app on Google Play. */
export const signInGoogle = async (productId: string, bucket: string | null) => act(async () => {
  const h = await headers();
  if (cameThrough(h)) {
    throw new UserError("Google sign-in only works on the Mac that runs Tentacle. Open it there and sign in once.");
  }
  if (bucket !== null) words([bucket], 500);
  const port = h.get("host")?.split(":").at(-1) ?? "3000";
  return startGoogle(await known(productId), bucket, port);
}, { refresh: false });
export const saveAppleKey = async (productId: string, values: Record<string, string>) => act(async () => {
  const { issuer, keyId, vendor, key } = values;
  words([issuer, keyId, vendor, key], 8000);
  await connectApple(await known(productId), { issuer, keyId, vendor, key });
});
export const saveCloudflareKey = async (productId: string, values: Record<string, string>) => act(async () => {
  words([values.token, values.account], 500);
  await connectCloudflare(await known(productId), values.token, values.account);
});

export const readSearch = async (productId: string, part: "quick" | "slow") => act(async () => refreshSearch(await known(productId), part === "slow" ? "slow" : "quick"), { refresh: false });

export const seeDraft = async (productId: string, id: string) => act<FixDraft>(async () => {
  words([id], 3000);
  return openDraft(await known(productId), id);
}, { refresh: false });

export const saveDraft = async (productId: string, id: string, after: string) => act(async () => {
  words([id, after], 20_000);
  return applyDraft((await known(productId)).id, id, after);
});

/** Set aside, or copied by hand. Hides the fix for a month. */
export const finishFix = async (productId: string, id: string) => act(async () => {
  words([id], 3000);
  await markFix((await known(productId)).id, id, true);
});
export const undoFix = async (productId: string, id: string) => act(async () => {
  words([id], 3000);
  await undoDraft((await known(productId)).id, id);
});

export const compareClaims = async (productId: string) => act(async () => compareLlms(await known(productId)));
