import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { Product } from "@/lib/types";
import { getProductBySlug } from "@/server/db/products";

/** The product in the address, read at request time. */
export async function productPage(params: Promise<{ product: string }>): Promise<Product> {
  await connection();
  return await getProductBySlug((await params).product) ?? notFound();
}
