"use server";
import { act, UserError } from "@/server/action";
import { getProduct } from "@/server/db/products";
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

export const readRevenueCat = async (productIds: string[]) => act(async () => {
  if (!Array.isArray(productIds) || productIds.length > 50) throw new UserError("Those products can't be read.");
  const changed = await Promise.all(productIds.map(async (id) => refreshRevenue(await known(id))));
  return changed.some(Boolean);
}, { refresh: false });
