import { notFound } from "next/navigation";
import { connection } from "next/server";
import { CopyChannelMenu, FormatsWriting } from "@/features/memory";
import { parseChannel } from "@/lib/channels";
import { listMemory } from "@/server/db/create";
import { getProductBySlug, listProducts } from "@/server/db/products";
import { loadFormats } from "@/server/formats";
import { ensureStarterWriting } from "@/server/memory";
import { FormatsView } from "./formats-view";

type Search = Record<string, string | string[] | undefined>;

export async function FormatsScreen({ params, searchParams }: { params: Promise<{ product: string }>; searchParams: Promise<Search> }) {
  const [{ product: slug }, search] = await Promise.all([params, searchParams]);
  await connection();
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  const channel = parseChannel(search.channel);
  const [formats] = await Promise.all([loadFormats(), ensureStarterWriting(product.id, product.name)]);
  const [items, allProducts] = await Promise.all([listMemory(product.id), listProducts()]);
  const others = allProducts.filter((p) => p.id !== product.id).map(({ id, name }) => ({ id, name }));
  const hasFormats = formats.some((f) => f.channel === channel);
  const hasChannelMemory = items.some((m) => m.channel === channel && (m.part === "hook" || m.part === "rule"));

  return (
    <FormatsView
      slug={product.slug}
      productName={product.name}
      channel={channel}
      formats={formats}
      hasChannelMemory={hasChannelMemory}
      moreMenu={<CopyChannelMenu productId={product.id} channel={channel} items={items} others={others} />}
      writing={<FormatsWriting product={{ id: product.id, name: product.name }} channel={channel} hasFormats={hasFormats} items={items} />}
    />
  );
}
