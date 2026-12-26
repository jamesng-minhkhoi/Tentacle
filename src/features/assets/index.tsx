import { notFound } from "next/navigation";
import { connection } from "next/server";
import { listAssets } from "@/server/db/create";
import { getProductBySlug } from "@/server/db/products";
import { recentDays } from "@/server/scan";
import type { Product } from "@/lib/types";
import { AssetsView } from "./assets-view";
import { toView } from "./labels";

async function loadViews(product: Product) {
  const assets = (await listAssets(product.id)).filter((a) => a.kind !== "quote" && a.kind !== "moment");
  const now = Date.now();
  return assets.map((a) => toView(a, now, recentDays));
}

export async function AssetsScreen({ params }: { params: Promise<{ product: string }> }) {
  const { product: slug } = await params;
  await connection();
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  return <AssetsView productId={product.id} slug={product.slug} assets={await loadViews(product)} />;
}
