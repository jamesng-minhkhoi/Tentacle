"use client";
import { useState } from "react";
import { AddPill, ChoicePill, MemoryCard, MemoryColumns, MemoryEntry, Page, PageHeader } from "@/components/shared";
import { Text } from "@/components/ui";
import type { MemoryItem } from "@/lib/types";
import { AddDialog } from "./dialogs";
import { parts } from "./parts";
import { useMemory } from "./use-memory";

export function VoiceView({ productId, items, needed }: { productId: string; items: MemoryItem[]; needed: number }) {
  const memory = useMemory(productId, items);
  const [pasting, setPasting] = useState(false);
  const sounds = memory.of("voice");
  const posts = memory.of("voice-example");
  const entry = (item: MemoryItem) => (
    <MemoryEntry key={item.id} look="tile" text={item.text} evidence={item.evidence} maxLength={parts[item.part].max}
      onSave={(text) => memory.edit(item, text)} onRemove={() => memory.remove(item)} />
  );

  return (
    <Page>
      <PageHeader title="Taste" description="Voice · how Tentacle sounds when it writes for this product." />
      <MemoryColumns gap="md">
        <MemoryCard size="md" title="How you sound" description="Learned from your own posts and your edits. Click to correct.">
          <ChoicePill label="Language" choice="English" />
          {sounds.map(entry)}
          {posts.length >= needed
            ? <AddPill loading={memory.learning} onClick={memory.learn}>{memory.learning ? "Reading your posts, up to 3 minutes" : "Learn my voice"}</AddPill>
            : <Text variant="small" tone="secondary">{`Paste ${needed} posts you wrote and Tentacle can learn how you sound. ${posts.length} of ${needed} so far.`}</Text>}
        </MemoryCard>
        <MemoryCard size="md" title="Posts that sound like you" description="New drafts are checked against these.">
          {posts.map(entry)}
          <AddPill onClick={() => setPasting(true)}>Paste a post you wrote</AddPill>
        </MemoryCard>
      </MemoryColumns>
      {pasting && <AddDialog part="voice-example" onAdd={memory.add} onClose={() => setPasting(false)} />}
    </Page>
  );
}
