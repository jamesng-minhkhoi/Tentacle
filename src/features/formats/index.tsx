import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getProductBySlug } from "@/server/db/products";
import { loadFormats } from "@/server/formats";
import { FormatsView } from "./formats-view";

export async function FormatsScreen({ params }: { params: Promise<{ product: string }> }) {
  const { product: slug } = await params;
  await connection();
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  return <FormatsView slug={product.slug} productName={product.name} formats={await loadFormats()} />;
}
