import { notFound } from "next/navigation";
import { connection } from "next/server";
import { listAssets, listMemory } from "@/server/db/create";
import { getProductBySlug } from "@/server/db/products";
import { voiceExamplesNeeded } from "@/server/memory";
import { KnowledgeView } from "./knowledge-view";

export { CopyChannelMenu, FormatsWriting } from "./formats-writing";

export async function KnowledgeScreen({ params }: { params: Promise<{ product: string }> }) {
  const { product: slug } = await params;
  await connection();
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  const [items, assets] = await Promise.all([listMemory(product.id), listAssets(product.id)]);
  return <KnowledgeView product={{ id: product.id, name: product.name }} slug={product.slug} items={items} assets={assets} needed={voiceExamplesNeeded} />;
}
