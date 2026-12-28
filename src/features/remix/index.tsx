import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { EmptyState, Page } from "@/components/shared";
import { Button } from "@/components/ui";
import { activeLanguage, productLanguages } from "@/lib/languages";
import { asksStory } from "@/lib/remix-rules";
import type { Product, RemixSession } from "@/lib/types";
import { getFormat, getRemix, listAssets, listMemory } from "@/server/db/create";
import { getProductBySlug } from "@/server/db/products";
import { savedApps } from "@/server/four-apps";
import { storyNumbers } from "@/server/maker-numbers";
import { writingRound } from "@/server/remix";
import { AppsView } from "./apps-view";
import { RemixStart } from "./remix-start";
import { RemixView } from "./remix-view";

type Search = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) || null;
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

async function OpenRemix({ session, product }: { session: RemixSession; product: Product }) {
  const [format, memory, assets] = await Promise.all([getFormat(session.formatId), listMemory(product.id), listAssets(product.id)]);
  const facts = memory.filter((m) => m.part === "context");
  const sources = Object.fromEntries(facts.filter((m) => /^from /i.test(m.evidence)).map((m) => [m.text, lowerFirst(m.evidence)]));
  const numbers = format && asksStory(format.type) ? await storyNumbers(product) : [];
  return (
    <RemixView key={session.id} initial={session} writing={writingRound(session.id)} known={facts[0] ?? null} sources={sources} numbers={numbers}
      productLanguages={productLanguages(product)} defaultLanguage={activeLanguage(product)} assets={assets}
      slug={product.slug} productName={product.name} channel={format?.channel ?? "threads"} formatName={format?.name ?? "Remix"} formatType={format?.type ?? null} />
  );
}

export async function RemixScreen({ params, searchParams }: { params: Promise<{ product: string }>; searchParams: Promise<Search> }) {
  const [{ product: slug }, search] = await Promise.all([params, searchParams]);
  await connection();
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  const formats = `/p/${product.slug}/socials/formats`;
  const [sessionId, formatId] = [first(search.session), first(search.format)];

  if (sessionId) {
    const session = await getRemix(sessionId);
    if (session?.productId === product.id) return <OpenRemix session={session} product={product} />;
    return <Page><EmptyState title="This remix is gone." muted="Start a new one." action={<Button variant="primary" href={formats}>Pick a format</Button>} /></Page>;
  }
  if (!formatId) redirect(formats);
  const format = await getFormat(formatId);
  if (format && format.channel !== "threads") redirect(`${formats}?channel=${format.channel}`);
  if (format?.type === "apps") {
    const [apps, memory] = await Promise.all([savedApps(product.id), listMemory(product.id)]);
    return <AppsView product={{ id: product.id, slug: product.slug, name: product.name, icon: product.icon }} format={{ id: format.id, name: format.name }} saved={apps} known={memory.find((m) => m.part === "context") ?? null} />;
  }
  return <RemixStart productId={product.id} slug={product.slug} productName={product.name} formatId={formatId} assetId={first(search.asset)} />;
}
