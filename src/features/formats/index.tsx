import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { parseChannel } from "@/lib/channels";
import { activeLanguage, inLanguage, languageCode, productLanguages } from "@/lib/languages";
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
  const library = search.view === "library";
  const languages = productLanguages(product);
  const activeLang = activeLanguage(product);
  const rawLang = typeof search.lang === "string" ? search.lang : null;
  const languageFilter = library ? (rawLang && rawLang !== "all" ? languageCode(rawLang) : null) : activeLang;
  const live = formats.filter(f => f.channel === channel && (!languageFilter || inLanguage(f.languages, languageFilter)));
  const selected = live.find(f => f.id === search.format)?.id ?? live[0]?.id ?? "";
  if (search.channel !== channel || search.format === undefined || search.view !== (library ? "library" : "formats")) {
    const query = new URLSearchParams({ channel, format: selected, view: library ? "library" : "formats" });
    redirect(`/p/${product.slug}/socials/formats?${query}`);
  }
  const [items, allProducts] = await Promise.all([listMemory(product.id), listProducts()]);
  const others = allProducts.filter((p) => p.id !== product.id).map(({ id, name }) => ({ id, name }));
  const writing = items.filter(m => (m.channel === channel && ["hook", "rule", "place"].includes(m.part)) ||
    (library && (!m.channel || m.channel === channel) && ["voice", "voice-example"].includes(m.part)));
  return (
    <FormatsView key={channel} slug={product.slug} product={{ id: product.id, name: product.name, icon: product.icon }}
      channel={channel} formats={formats} selected={selected} productLanguages={languages}
      activeLanguage={activeLang} languageFilter={languageFilter}
      library={library} items={writing} others={others} />
  );
}
