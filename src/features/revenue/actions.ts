"use server";
import { act, isUserError, UserError } from "@/server/action";
import { getProduct } from "@/server/db/products";
import { refreshPolar } from "@/server/polar-sales";
import { connectRevenue, refreshRevenue } from "@/server/revenue";

async function known(productId: string) {
  const product = typeof productId === "string" ? await getProduct(productId) : null;
  if (!product) throw new UserError("That product isn't here anymore.");
  return product.id;
}

export const saveRevenueKey = async (productId: string, key: string) => act(async () => {
  if (typeof key !== "string" || !key.trim() || key.length > 5000) throw new UserError("Paste a RevenueCat secret key.");
  return connectRevenue(await known(productId), key);
});

/** Reads every store that is due. One that fails doesn't hold back the others. */
export const readRevenue = async (productIds: string[]) => act(async () => {
  if (!Array.isArray(productIds) || productIds.length > 50) throw new UserError("Those products can't be read.");
  const ids = await Promise.all(productIds.map(known));
  const reads = await Promise.allSettled(ids.flatMap((id) => [refreshRevenue(id), refreshPolar(id)]));
  const failed = reads.find((r) => r.status === "rejected");
  if (failed && !isUserError(failed.reason)) throw failed.reason;
  return { changed: reads.some((r) => r.status === "fulfilled" && r.value), problem: failed ? (failed.reason as Error).message : null };
}, { refresh: false });
