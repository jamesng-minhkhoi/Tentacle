import { notFound } from "next/navigation";
import { connection } from "next/server";
import { productLanguages } from "@/lib/languages";
import { listAssets } from "@/server/db/create";
import { getProductBySlug } from "@/server/db/products";
import { AssetsView } from "./assets-view";

export async function AssetsScreen({ params }: { params: Promise<{ product: string }> }) {
  const { product: slug } = await params;
  await connection();
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  const assets = (await listAssets(product.id)).filter((a) => a.kind !== "quote" && a.kind !== "moment");
  return <AssetsView productId={product.id} productName={product.name} productLanguages={productLanguages(product)} slug={product.slug} assets={assets} />;
}
