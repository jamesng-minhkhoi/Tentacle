"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MemoryCard, MemoryColumns, MemoryEntry, Page, PageHeader, PostExample, PostExamples } from "@/components/shared";
import { Button, Inline, Menu, Text } from "@/components/ui";
import type { MemoryItem, MemoryPart } from "@/lib/types";
import { AddDialog, PostDialog } from "./dialogs";
import { parts } from "./parts";
import { useMemory } from "./use-memory";

type Named = { id: string; name: string };
const addable = ["context", "taste", "pick", "pass"] as const;

export function TasteView({ product, slug, items, others }: { product: Named; slug: string; items: MemoryItem[]; others: Named[] }) {
  const router = useRouter();
  const memory = useMemory(product.id, items);
  const [adding, setAdding] = useState<MemoryPart | null>(null);
  const [opened, setOpened] = useState<MemoryItem | null>(null);

  const cards = [
    { part: "context", title: "Context", description: `What’s true about ${product.name}`, empty: "Nothing yet. Add what is always true, like who it’s for." },
    { part: "taste", title: "Taste", description: `How ${product.name} posts`, empty: "Nothing yet. Every remix you finish adds to this." },
  ] as const;
  const examples = [
    { part: "pick", title: "You pick these", empty: "Posts you pick while remixing show up here." },
    { part: "pass", title: "You pass on these", empty: "Posts you pass on show up here." },
  ] as const;

  return (
    <Page>
      <PageHeader title="Taste" description={`${product.name} · used in every remix for this product`} actions={<>
        <Menu trigger={<Button variant="primary">+ Add</Button>} items={addable.map((part) => ({ label: parts[part].add, onSelect: () => setAdding(part) }))} />
        <Menu trigger={<Button aria-label="More">⋯</Button>} items={[
          { label: "Voice", onSelect: () => router.push(`/p/${slug}/socials/taste/voice`) },
          ...others.map((other) => ({ label: `Copy taste from ${other.name}`, onSelect: () => void memory.copyFrom(other) })),
        ]} />
      </>} />
      <MemoryColumns>
        {cards.map(({ part, title, description, empty }) => {
          const list = memory.of(part);
          return (
            <MemoryCard key={part} title={title} description={description}>
              {list.map((item) => (
                <MemoryEntry key={item.id} text={item.text} evidence={item.evidence} maxLength={parts[part].max}
                  onSave={(text) => memory.edit(item, text)} onRemove={() => memory.remove(item)} />
              ))}
              {list.length === 0 && <Text variant="small" tone="secondary">{empty}</Text>}
            </MemoryCard>
          );
        })}
      </MemoryColumns>
      <Inline gap={10} align="start">
        {examples.map(({ part, title, empty }) => {
          const list = memory.of(part).reverse();
          return (
            <PostExamples key={part} title={title} empty={list.length === 0 ? empty : undefined}>
              {list.map((item) => <PostExample key={item.id} text={item.text} passed={part === "pass"} onOpen={() => setOpened(item)} />)}
            </PostExamples>
          );
        })}
      </Inline>
      {adding && <AddDialog part={adding} onAdd={memory.add} onClose={() => setAdding(null)} />}
      {opened && <PostDialog item={opened} onSave={(text) => memory.edit(opened, text)} onRemove={() => memory.remove(opened)} onClose={() => setOpened(null)} />}
    </Page>
  );
}
