"use client";
import { useState } from "react";
import { HoursChip, LanguageChip, MemoryCard, ScopeChip, WritingGroup, WritingRow, PlaceRow, PlaceTable } from "@/components/shared";
import { Button, Menu, Text, TextButton } from "@/components/ui";
import type { ChannelName } from "@/lib/channels";
import { inLanguage } from "@/lib/languages";
import { channelFixedRules, placeStatsFor } from "@/lib/starter-writing";
import { builtIns } from "@/lib/topics";
import { appliesTo } from "@/lib/composer";
import type { Format, MemoryItem } from "@/lib/types";
import { AddPlaceDialog } from "./dialogs";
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

export function RedditPlaces({ memory }: { memory: ReturnType<typeof useMemory> }) {
  const [open, setOpen] = useState(false);
  return <>
    <PlacesCard places={memory.of("place", "reddit")} onAdd={() => setOpen(true)} onRemove={memory.remove} />
    {open && <AddPlaceDialog onAdd={text => memory.add("place", text, "reddit")} onClose={() => setOpen(false)} />}
  </>;
}

export function FormatsWriting({ memory, channel, formats, part, current, language, productLanguages, productName, onAdd }: {
  memory: ReturnType<typeof useMemory>; channel: ChannelName; formats: Format[];
  part: "hook" | "rule"; current?: string; language?: string | null; productLanguages?: string[]; productName?: string; onAdd: () => void;
}) {
  const library = current === undefined;
  const items = memory.of(part, channel)
    .filter(m => (library || appliesTo(m, current)) && (!language || inLanguage(m.languages, language)))
    .sort((a, b) => Number(a.evidence === "Starter") - Number(b.evidence === "Starter") || Number(!a.scope) - Number(!b.scope));
  const fixed = part === "rule" && library && channelFixedRules[channel];
  return (
    <WritingGroup part={part} library={library} onAdd={onAdd}>
      {items.map(item => (
        <WritingRow key={item.id} text={item.text} evidence={library ? item.evidence : undefined}
          hook={part === "hook"} max={parts[part].max} onEdit={text => memory.edit(item, text)} onRemove={() => memory.remove(item)}
          hours={item.hours ? <HoursChip hours={item.hours} onChange={next => memory.setHours(item, next)} /> : undefined}
          language={productLanguages ? (
            <LanguageChip languages={item.languages} productLanguages={productLanguages} productName={productName}
              subtleWhenAll onChange={library ? next => memory.setLanguages(item, next) : undefined} />
          ) : undefined}>
          <ScopeChip formats={formats} scope={item.scope ?? null} library={library} onChange={scope => memory.scope(item, scope)} />
        </WritingRow>
      ))}
      {fixed && <WritingRow text={fixed.text} evidence={fixed.caption + ", can’t be changed"}>
        <ScopeChip library formats={formats} scope={null} />
      </WritingRow>}
      {library && part === "rule" && builtIns.map(text => <WritingRow key={text} text={text} evidence="Built in">
        <ScopeChip library locked formats={[]} scope={null} />
      </WritingRow>)}
      {!fixed && part === "hook" && !items.length && library && <Text variant="small" tone="secondary">Nothing yet.</Text>}
    </WritingGroup>
  );
}
