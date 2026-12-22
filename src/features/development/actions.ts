"use server";
import { act, UserError } from "@/server/action";
import { getProduct } from "@/server/db/products";
import { refreshRepo } from "@/server/development";

export const readGitHub = async (productId: string) => act(async () => {
  const product = typeof productId === "string" ? await getProduct(productId) : null;
  if (!product) throw new UserError("That product isn't here anymore.");
  return refreshRepo(product);
}, { refresh: false });
