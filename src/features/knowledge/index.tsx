import { notFound } from "next/navigation";
import { connection } from "next/server";
import { isFixMoment, releaseName } from "@/lib/moments";
import { knowledgeLines } from "@/lib/topics";
import { listAssets, listMemory } from "@/server/db/create";
import { decidedReleases, topicList } from "@/server/db/knowledge";
import { getProductBySlug } from "@/server/db/products";
import { KnowledgeView } from "@/features/memory";

export async function KnowledgeScreen({ params }: { params: Promise<{ product: string }> }) {
  const { product: slug } = await params;
  await connection();
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  const [items, assets, { kind, topics }, decided] = await Promise.all([
    listMemory(product.id), listAssets(product.id), topicList(product.id, product.name), decidedReleases(product.id),
  ]);
  const releases = assets.filter(a => a.kind === "moment" && !isFixMoment(a.name) && !decided.has(a.id))
    .map(a => ({ id: a.id, name: releaseName(a.name) }));
  return <KnowledgeView key={product.id} product={{ id: product.id, name: product.name }} slug={product.slug}
    kind={kind} topics={topics} lines={knowledgeLines(items, assets, topics)} releases={releases} />;
}
