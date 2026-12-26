"use client";
import { useRouter } from "next/navigation";
import { startTransition, useEffect, useOptimistic, useState, type ReactNode } from "react";
import { AddPill, MemoryCard, MemoryColumns, MemoryEntry, MemoryLinkEntry, Page, PageHeader } from "@/components/shared";
import { Menu, Stack, Text, TextButton, toast } from "@/components/ui";
import { isFixMoment, releaseName } from "@/lib/moments";
import type { Asset, MemoryItem, MemoryPart } from "@/lib/types";
import { addQuote, lookInFolder, setKnowledgeAssetsRemoved } from "./actions";
import { AddDialog, QuoteDialog } from "./dialogs";
import { parts } from "./parts";
import { useMemory } from "./use-memory";

type Props = { product: { id: string; name: string }; slug: string; items: MemoryItem[]; assets: Asset[]; needed: number };
const addLink = (onClick: () => void) => <TextButton underline={false} onClick={onClick}>+ Add</TextButton>;

function fixSummary(count: number): string {
  if (count === 0) return "";
  return `${count} small ${count === 1 ? "fix" : "fixes"} left out`;
}

function MomentsCard({ moments, fixCount, assetHref }: { moments: Asset[]; fixCount: number; assetHref: (id: string) => string }) {
  const fixLine = fixSummary(fixCount);
  return (
    <MemoryCard title="What’s new" description="Releases people would notice">
      {moments.map((m, i) => (
        <MemoryLinkEntry key={m.id} href={assetHref(m.id)} text={releaseName(m.name)}
          evidence={i === moments.length - 1 && fixLine ? `From Development. ${fixLine}` : "From Development"} />
      ))}
      {moments.length === 0 && <Text variant="small" tone="secondary">{fixLine || "Nothing new yet. Releases from Development appear here."}</Text>}
    </MemoryCard>
  );
}

function QuotesCard({ quotes, assetHref, onAdd, onRemove }: { quotes: Asset[]; assetHref: (id: string) => string; onAdd: () => void; onRemove: (a: Asset) => void }) {
  return (
    <MemoryCard title="What people said" description="Reviews and messages you saved" action={addLink(onAdd)}>
      {quotes.map((q) => (
        <MemoryLinkEntry key={q.id} href={assetHref(q.id)} text={q.text ?? q.name} evidence={q.source} onRemove={() => onRemove(q)} />
      ))}
      {quotes.length === 0 && <Text variant="small" tone="secondary">Nothing yet. Save a review or message someone sent you.</Text>}
    </MemoryCard>
  );
}

function VoiceCard({ productName, voice, voiceExamples, needed, learning, onLearn, onAdd, renderEntry }: {
  productName: string; voice: MemoryItem[]; voiceExamples: MemoryItem[]; needed: number; learning: boolean;
  onLearn: () => void; onAdd: (part: "voice" | "voice-example") => void; renderEntry: (item: MemoryItem) => ReactNode;
}) {
  const empty = voice.length === 0 && voiceExamples.length === 0;
  return (
    <MemoryCard title={`How ${productName} sounds`} description="On every channel" action={(
      <Menu trigger={<TextButton underline={false}>+ Add</TextButton>} items={[
        { label: "How it sounds", onSelect: () => onAdd("voice") },
        { label: "A post you wrote", onSelect: () => onAdd("voice-example") },
      ]} />
    )}>
      {voice.map(renderEntry)}
      {voiceExamples.map(renderEntry)}
      {empty && <Text variant="small" tone="secondary">Nothing yet. Add a habit or paste posts you wrote.</Text>}
      {voiceExamples.length >= needed && (
        <AddPill loading={learning} onClick={onLearn}>{learning ? "Reading your posts, up to 3 minutes" : "Learn my voice"}</AddPill>
      )}
    </MemoryCard>
  );
}

export function KnowledgeView({ product, slug, items, assets: savedAssets, needed }: Props) {
  const router = useRouter();
  const memory = useMemory(product.id, items);
  const [assets, hideAsset] = useOptimistic(savedAssets, (list, id: string) => list.filter((a) => a.id !== id));
  const [adding, setAdding] = useState<MemoryPart | "quote" | null>(null);

  useEffect(() => {
    let current = true;
    void lookInFolder(product.id).then((result) => {
      if (current && result.ok && result.data.added > 0) router.refresh();
    }).catch(() => undefined);
    return () => { current = false; };
  }, [product.id, router]);

  const context = memory.of("context");
  const never = memory.of("never");
  const moments = assets.filter((a) => a.kind === "moment" && !isFixMoment(a.name));
  const fixCount = assets.filter((a) => a.kind === "moment" && isFixMoment(a.name)).length;
  const quotes = assets.filter((a) => a.kind === "quote");

  const restoreAssets = (ids: string[], removed: boolean) => startTransition(async () => {
    const result = await setKnowledgeAssetsRemoved(ids, removed).catch(() => null);
    if (!result?.ok) toast.error("Couldn't undo that", result?.error);
  });
  const saveQuote = async (text: string) => {
    const result = await addQuote(product.id, text).catch(() => null);
    if (result?.ok) { toast.undo({ title: "Quote saved", onUndo: () => restoreAssets([result.data], true) }); return true; }
    toast.error("Couldn't save the quote", result?.error);
    return false;
  };
  const removeAsset = (asset: Asset) => startTransition(async () => {
    hideAsset(asset.id);
    const result = await setKnowledgeAssetsRemoved([asset.id], true).catch(() => null);
    if (result?.ok) toast.undo({ title: "Removed", description: (asset.text ?? asset.name).slice(0, 80), onUndo: () => restoreAssets([asset.id], false) });
    else toast.error("Couldn't remove that", result?.error);
  });

  const entry = (item: MemoryItem) => (
    <MemoryEntry key={item.id} text={item.text} evidence={item.evidence} maxLength={parts[item.part].max}
      onSave={(text) => memory.edit(item, text)} onRemove={() => memory.remove(item)} />
  );
  const assetHref = (id: string) => `/p/${slug}/socials/queue?asset=${encodeURIComponent(id)}`;

  return (
    <Page>
      <PageHeader title="Knowledge" description={`${product.name} · Socials`} />
      <MemoryColumns align="start">
        <Stack gap={4}>
          <MemoryCard title="What’s true" description="Facts posts can use" action={addLink(() => setAdding("context"))}>
            {context.map(entry)}
            {context.length === 0 && <Text variant="small" tone="secondary">Nothing yet. Add what is always true, like who it’s for.</Text>}
          </MemoryCard>
          <MomentsCard moments={moments} fixCount={fixCount} assetHref={assetHref} />
        </Stack>
        <Stack gap={4}>
          <MemoryCard title="Never say" description="On any channel" action={addLink(() => setAdding("never"))}>
            {never.map(entry)}
            {never.length === 0 && <Text variant="small" tone="secondary">Nothing yet. Add what posts should never claim.</Text>}
          </MemoryCard>
          <VoiceCard productName={product.name} voice={memory.of("voice")} voiceExamples={memory.of("voice-example")}
            needed={needed} learning={memory.learning} onLearn={memory.learn} onAdd={setAdding} renderEntry={entry} />
          <QuotesCard quotes={quotes} assetHref={assetHref} onAdd={() => setAdding("quote")} onRemove={removeAsset} />
        </Stack>
      </MemoryColumns>
      {adding && adding !== "quote" && <AddDialog part={adding} onAdd={memory.add} onClose={() => setAdding(null)} />}
      {adding === "quote" && <QuoteDialog onSave={saveQuote} onClose={() => setAdding(null)} />}
    </Page>
  );
}
