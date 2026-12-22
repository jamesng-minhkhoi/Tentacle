import { notFound } from "next/navigation";
import { connection } from "next/server";
import { listMemory } from "@/server/db/create";
import { getProductBySlug, listProducts } from "@/server/db/products";
import { voiceExamplesNeeded } from "@/server/memory";
import { TasteView } from "./taste-view";
import { VoiceView } from "./voice-view";

type Props = { params: Promise<{ product: string }> };

async function load(params: Props["params"]) {
  const { product: slug } = await params;
  await connection();
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  return { product, items: await listMemory(product.id) };
}

export async function TasteScreen({ params }: Props) {
  const { product, items } = await load(params);
  const others = (await listProducts()).filter((p) => p.id !== product.id).map(({ id, name }) => ({ id, name }));
  return <TasteView product={{ id: product.id, name: product.name }} slug={product.slug} items={items} others={others} />;
}

export async function VoiceScreen({ params }: Props) {
  const { product, items } = await load(params);
  return <VoiceView productId={product.id} items={items} needed={voiceExamplesNeeded} />;
}
