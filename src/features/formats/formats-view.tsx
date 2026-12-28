"use client";
import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import { allLanguagesValue, EmptyState, LanguagePicker, ToneTable, FormatList, Workbench, WritingDialog } from "@/components/shared";
import { Button, Text, toast } from "@/components/ui";
import { CopyChannelMenu, FormatsWriting, RedditPlaces, parts, useMemory } from "@/features/memory";
import { channelLabels, type ChannelName } from "@/lib/channels";
import { inLanguage } from "@/lib/languages";
import { writerSelection, writerCount } from "@/lib/memory-prompt";
import { evidenceFor } from "@/lib/format-evidence";
import type { Format, MediaItem, MemoryItem } from "@/lib/types";
import { createFormat, removeFormat, selectLanguageAction, setFormatLanguagesAction } from "./actions";
import { Editor } from "./editor";

type Item = Format & { image: MediaItem | null };
type Named = { id: string; name: string };
type Props = {
  slug: string; product: Named & { icon: string | null }; channel: ChannelName; formats: Item[];
  selected?: string; library: boolean; items: MemoryItem[]; others: Named[];
  productLanguages: string[]; activeLanguage: string; languageFilter: string | null;
};

type FormatPatch = { id: string; remove?: boolean; languages?: string[] | null; examples?: Format["examples"] };

function patchFormats(list: Item[], patch: FormatPatch): Item[] {
  if (patch.remove) return list.filter(f => f.id !== patch.id);
  return list.map(f => f.id === patch.id ? {
    ...f,
    ...(patch.languages !== undefined && { languages: patch.languages }),
    ...(patch.examples !== undefined && { examples: patch.examples }),
  } : f);
}

function useFormats(props: Props) {
  const { slug, product, channel, formats, selected, library } = props;
  const router = useRouter();
  const [creating, start] = useTransition();
  const [shown, mutate] = useOptimistic(formats, patchFormats);
  const [chosenLang, setChosenLang] = useState<string>(library ? (props.languageFilter ?? allLanguagesValue) : props.activeLanguage);
  const [knownLanguages, setKnownLanguages] = useState<string[]>(props.productLanguages);
  const filterCode = library ? (chosenLang === allLanguagesValue ? null : chosenLang) : chosenLang;
  const list = shown.filter(f => f.channel === channel && (!filterCode || inLanguage(f.languages, filterCode)));
  const current = list.find(f => f.id === selected) ?? list[0];
  const href = (ch: ChannelName, isLibrary: boolean, id?: string, lang?: string) => {
    const format = id ?? (ch === channel ? current : shown.find(f => f.channel === ch))?.id ?? "";
    const query = new URLSearchParams({ channel: ch, format, view: isLibrary ? "library" : "formats" });
    if (isLibrary && lang && lang !== allLanguagesValue) query.set("lang", lang);
    return `/p/${slug}/socials/formats?${query}`;
  };
  const pickLanguage = (code: string) => {
    setChosenLang(code);
    if (code === allLanguagesValue) {
      if (library) router.replace(href(channel, true, undefined, code), { scroll: false });
      return;
    }
    if (!knownLanguages.includes(code)) setKnownLanguages(prev => [...prev, code]);
    if (library) router.replace(href(channel, true, undefined, code), { scroll: false });
    start(async () => {
      const result = await selectLanguageAction(product.id, code).catch(() => null);
      if (!result?.ok) toast.error("Couldn’t switch language", result?.error);
      else router.refresh();
    });
  };
  const changeFormatLanguages = (format: Item, next: string[] | null) => start(async () => {
    const prev = format.languages ?? null;
    mutate({ id: format.id, languages: next });
    const result = await setFormatLanguagesAction(format.id, next).catch(() => null);
    if (!result?.ok) return toast.error("Couldn’t update format languages", result?.error);
    toast.undo({ title: "Changed format languages", onUndo: async () => {
      const restored = await setFormatLanguagesAction(format.id, prev).catch(() => null);
      if (!restored?.ok) toast.error("Couldn’t undo that", restored?.error);
      else router.refresh();
    } });
    router.refresh();
  });
  const create = () => start(async () => {
    const result = await createFormat(channel).catch(() => null);
    if (!result?.ok) return toast.error("Couldn’t add a format", result?.error);
    router.push(href(channel, false, result.data), { scroll: false });
  });
  const remove = (format: Item) => start(async () => {
    mutate({ id: format.id, remove: true });
    const result = await removeFormat(format.id, true).catch(() => null);
    if (!result?.ok) return toast.error("Couldn’t remove format", result?.error);
    router.replace(href(channel, false, list.find(f => f.id !== format.id)?.id ?? ""), { scroll: false });
    toast.undo({ title: `Removed ${format.name}`, onUndo: async () => {
      const restored = await removeFormat(format.id, false).catch(() => null);
      if (!restored?.ok) return toast.error("Couldn’t restore format", restored?.error);
      router.replace(href(channel, false, format.id), { scroll: false });
    } });
  });
  return { current, /** The format a new hook or rule starts on. Writing rules has none. */ here: library ? undefined : current, list, shown, href, creating, create, remove, chosenLang, filterCode, knownLanguages, pickLanguage, changeFormatLanguages };
}

function headerAction({ library, productId, channel, items, others, slug, current }: {
  library: boolean; productId: string; channel: ChannelName; items: MemoryItem[]; others: Named[]; slug: string; current?: Item;
}) {
  if (library) return <CopyChannelMenu productId={productId} channel={channel} items={items} others={others} />;
  if (channel !== "threads") return <Text variant="small" tone="secondary">Tentacle writes for Threads today. Writing for {channelLabels[channel]} comes next.</Text>;
  return current && <Button variant="primary" href={`/p/${slug}/socials/remix?format=${encodeURIComponent(current.id)}`}>Write a post with this</Button>;
}

export function FormatsView(props: Props) {
  const { product, slug, channel, library, items, others } = props;
  const f = useFormats(props);
  const memory = useMemory(product.id, items);
  const [adding, setAdding] = useState<"hook" | "rule" | null>(null);
  const label = channelLabels[channel];
  const allChannelFormats = f.shown.filter(item => item.channel === channel);
  const writing = (part: "hook" | "rule") => (
    <FormatsWriting memory={memory} channel={channel} formats={allChannelFormats} part={part}
      current={f.here?.id} language={f.filterCode}
      productLanguages={f.knownLanguages} productName={product.name} onAdd={() => setAdding(part)} />
  );
  const copy = !f.list.length && channel !== "threads" && !items.some(m => m.part === "hook" || m.part === "rule") &&
    <Button loading={memory.copying} onClick={() => void memory.copyThreads(channel)}>Copy from Threads</Button>;
  const budget = writerSelection(items, [], channel, f.current?.id, f.filterCode ?? props.activeLanguage);
  const rows = f.list.map(format => ({ format, reason: evidenceFor(format, "").reason, href: f.href(channel, false, format.id) }));
  const toneItems = [...memory.of("voice"), ...memory.of("voice-example")].filter(m => !f.filterCode || inLanguage(m.languages, f.filterCode));
  const languageControl = (
    <LanguagePicker value={f.chosenLang} allowAll={library} productLanguages={f.knownLanguages}
      productName={product.name} onChange={f.pickLanguage} />
  );
  const action = headerAction({ library, productId: product.id, channel, items, others, slug, current: f.current });
  const emptyDesc = copy ? "Copy the formats, hooks and rules from Threads, then change what doesn’t fit." : "Add a new format to get started.";
  return (
    <Workbench product={product.name} channel={channel} library={library} href={f.href} languageControl={languageControl} action={action}>
      {library ? <>
        {budget.count < budget.total && <Text variant="small" tone="secondary">{writerCount(budget)}</Text>}
        <ToneTable channel={channel} items={toneItems} productLanguages={f.knownLanguages} productName={product.name}
          onLanguage={memory.setLanguages} onAdd={memory.add} onEdit={memory.edit} onRemove={memory.remove}
          onLimit={memory.limit} learning={memory.learning} onLearn={() => void memory.learn(channel, f.filterCode)} />
        {writing("rule")}
        {writing("hook")}
        {channel === "reddit" && <RedditPlaces memory={memory} />}
        {copy}
      </> : <>
        <FormatList rows={rows} current={f.current?.id} onCreate={f.create} creating={f.creating} />
        {f.current ? <Editor key={`${f.current.id}-${f.filterCode ?? ""}`} format={f.current} product={slug} icon={product.icon}
          language={f.filterCode ?? props.activeLanguage} productLanguages={f.knownLanguages} productName={product.name}
          onFormatLanguages={next => f.changeFormatLanguages(f.current!, next)}
          hooks={writing("hook")} rules={writing("rule")} onRemove={() => f.remove(f.current!)} />
          : <EmptyState title={`Nothing for ${label} yet`} description={emptyDesc} action={copy} />}
      </>}
      {adding && <WritingDialog part={adding} formats={allChannelFormats} current={f.here} max={parts[adding].max} channel={label}
        productLanguages={f.knownLanguages} productName={product.name} defaultLanguage={f.filterCode}
        onSave={(text, scope, languages, hours) => memory.add(adding, text, channel, scope, languages, hours)} onClose={() => setAdding(null)} />}
    </Workbench>
  );
}
