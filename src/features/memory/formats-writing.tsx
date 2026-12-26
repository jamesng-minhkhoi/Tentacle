"use client";
import { useState } from "react";
import { EmptyState, MemoryCard, MemoryColumns, MemoryEntry, PlaceRow, PlaceTable } from "@/components/shared";
import { Button, Inline, Menu, Stack, Text, TextButton } from "@/components/ui";
import { channelLabels, type ChannelName } from "@/lib/channels";
import { channelFixedRules, placeStatsFor } from "@/lib/starter-writing";
import type { MemoryItem } from "@/lib/types";
import { AddPlaceDialog, AddWritingDialog } from "./dialogs";
import { parts } from "./parts";
import { useMemory } from "./use-memory";

type Named = { id: string; name: string };
const addLink = (onClick: () => void) => <TextButton underline={false} onClick={onClick}>+ Add</TextButton>;

export function CopyChannelMenu({ productId, channel, items, others }: { productId: string; channel: ChannelName; items: MemoryItem[]; others: Named[] }) {
  const memory = useMemory(productId, items);
  if (others.length === 0) return null;
  return (
    <Menu trigger={<Button aria-label="More">⋯</Button>} items={others.map((other) => ({
      label: `Copy hooks and rules from ${other.name}`,
      onSelect: () => void memory.copyFrom(other, channel),
    }))} />
  );
}

function PlacesCard({ places, onAdd, onRemove }: { places: MemoryItem[]; onAdd: () => void; onRemove: (item: MemoryItem) => void }) {
  return (
    <MemoryCard title="Where to post" description="Only Reddit needs this" action={addLink(onAdd)}>
      {places.length > 0 ? (
        <PlaceTable>
          {places.map((p) => {
            const stats = placeStatsFor(p.text);
            return <PlaceRow key={p.id} name={p.text} goodScore={stats?.goodScore ?? null} removedPct={stats?.removedPct ?? null} onRemove={() => onRemove(p)} />;
          })}
        </PlaceTable>
      ) : <Text variant="small" tone="secondary">Nothing yet.</Text>}
    </MemoryCard>
  );
}

function CopyFromThreadsAction({ show, copying, onCopy }: { show: boolean; copying: boolean; onCopy: () => void }) {
  if (!show) return null;
  return <Inline><Button loading={copying} onClick={onCopy}>Copy from Threads</Button></Inline>;
}

function WritingDialogs({ adding, channel, onAddWriting, onAddPlace, onClose }: {
  adding: "hook" | "rule" | "place" | null; channel: ChannelName;
  onAddWriting: (part: "hook" | "rule", text: string, channels: ChannelName[]) => Promise<boolean>;
  onAddPlace: (text: string) => Promise<boolean>; onClose: () => void;
}) {
  if (adding === "place") return <AddPlaceDialog onAdd={onAddPlace} onClose={onClose} />;
  if (adding === "hook" || adding === "rule") {
    return <AddWritingDialog part={adding} channel={channel} onAdd={onAddWriting} onClose={onClose} />;
  }
  return null;
}

export function FormatsWriting({ product, channel, hasFormats, items }: {
  product: Named; channel: ChannelName; hasFormats: boolean; items: MemoryItem[];
}) {
  const memory = useMemory(product.id, items);
  const [adding, setAdding] = useState<"hook" | "rule" | "place" | null>(null);
  const label = channelLabels[channel];
  const isReddit = channel === "reddit";
  const hooks = memory.of("hook", channel);
  const rules = memory.of("rule", channel);
  const fixedRule = channelFixedRules[channel];
  const noneYet = hooks.length === 0 && rules.length === 0;
  const copy = () => void memory.copyThreads(channel);

  if (!hasFormats && noneYet && channel !== "threads") {
    return (
      <EmptyState title={`Nothing for ${label} yet`} description="Copy the formats, hooks and rules from Threads, then change what doesn’t fit."
        action={<Button loading={memory.copying} onClick={copy}>Copy from Threads</Button>} />
    );
  }

  const entry = (item: MemoryItem) => (
    <MemoryEntry key={item.id} text={item.text} evidence={item.evidence} maxLength={parts[item.part].max}
      onSave={(text) => memory.edit(item, text)} onRemove={() => memory.remove(item)} />
  );

  return (
    <Stack gap={4}>
      <MemoryColumns cols={isReddit ? 3 : 2}>
        <MemoryCard title="Hooks" description={isReddit ? "Titles that fit Reddit" : `First lines that fit ${label}`} action={addLink(() => setAdding("hook"))}>
          {hooks.map(entry)}
          {hooks.length === 0 && <Text variant="small" tone="secondary">Nothing yet.</Text>}
        </MemoryCard>
        <MemoryCard title="Rules" description={`How ${product.name} posts on ${label}`} action={addLink(() => setAdding("rule"))}>
          {rules.map(entry)}
          {fixedRule && <MemoryEntry readOnly text={fixedRule.text} evidence={fixedRule.caption} />}
          {rules.length === 0 && !fixedRule && <Text variant="small" tone="secondary">Nothing yet.</Text>}
        </MemoryCard>
        {isReddit && <PlacesCard places={memory.of("place", channel)} onAdd={() => setAdding("place")} onRemove={memory.remove} />}
      </MemoryColumns>
      <CopyFromThreadsAction show={hasFormats && noneYet && channel !== "threads"} copying={memory.copying} onCopy={copy} />
      <WritingDialogs adding={adding} channel={channel} onAddWriting={memory.addToChannels}
        onAddPlace={(text) => memory.add("place", text, "reddit")} onClose={() => setAdding(null)} />
    </Stack>
  );
}
