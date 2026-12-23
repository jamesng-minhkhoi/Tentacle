import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { EmptyState, Page } from "@/components/shared";
import { Button } from "@/components/ui";
import { getFormat, getRemix, listMemory } from "@/server/db/create";
import { getProductBySlug } from "@/server/db/products";
import { writingRound } from "@/server/remix";
import { RemixStart } from "./remix-start";
import { RemixView } from "./remix-view";

type Search = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) || null;

export async function RemixScreen({ params, searchParams }: { params: Promise<{ product: string }>; searchParams: Promise<Search> }) {
  const [{ product: slug }, search] = await Promise.all([params, searchParams]);
  await connection();
  const product = await getProductBySlug(slug);
  if (!product) notFound();
  const formats = `/p/${product.slug}/socials/formats`;
  const [sessionId, formatId] = [first(search.session), first(search.format)];

  if (sessionId) {
    const session = await getRemix(sessionId);
    if (session?.productId !== product.id) {
      return <Page><EmptyState title="This remix is gone." muted="Start a new one." action={<Button variant="primary" href={formats}>Pick a format</Button>} /></Page>;
    }
    const [format, memory] = await Promise.all([getFormat(session.formatId), listMemory(product.id)]);
    const known = memory.find((m) => m.part === "context") ?? null;
    return <RemixView key={session.id} initial={session} writing={writingRound(session.id)} known={known} slug={product.slug} productName={product.name} formatName={format?.name ?? "Remix"} />;
  }
  if (!formatId) redirect(formats);
  return <RemixStart productId={product.id} slug={product.slug} productName={product.name} formatId={formatId} assetId={first(search.asset)} />;
}
