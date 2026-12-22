"use client";
import { AddPill, AssetCard, AssetGrid, ChoicePill, FileDrop, MemoryCard, MemoryColumns, MemoryEntry, PostExample, PostExamples, Section } from "@/components/shared";
import { Button, Stack, toast } from "@/components/ui";

const card = { href: "/design-system", file: null, mime: null, menu: [{ label: "Remove", onSelect: () => toast.show("Removed") }] };
const say = (what: string) => () => toast.show(what);

/** Assets, Taste and Voice pieces, with sample content. */
export function MemoryTab() {
  return (
    <Stack gap={12}>
      <Section title="Asset cards" description="The card is the link. Its menu shows on hover or focus.">
        <AssetGrid title="Just happened">
          <AssetCard {...card} name="You shipped Remix" detail="From Development · yesterday" kind="moment" text={null} isNew />
          <AssetCard {...card} name="A nice review" detail="You saved this · 3 days ago" kind="quote" text="this replaced four tabs for me" isNew />
          <AssetCard {...card} name="My desk at 1am" detail="Your photo" kind="photo" text={null} />
        </AssetGrid>
      </Section>
      <Section title="File drop" description="Drop files anywhere on the window, or choose them.">
        <FileDrop accept="image/*" label="Drop files" onFiles={(files) => toast.show(`${files.length} files`)}>
          {(open) => <Button onClick={open}>Choose files</Button>}
        </FileDrop>
      </Section>
      <Section title="Memory cards" description="Click the words to fix them. Remove shows on hover or focus.">
        <Stack gap={5}>
          <MemoryColumns>
            <MemoryCard title="Context" description="What’s true about the product">
              <MemoryEntry text="Runs locally, on your Mac" evidence="You added this" maxLength={300} onSave={say("Saved")} onRemove={say("Removed")} />
            </MemoryCard>
            <MemoryCard size="md" title="How you sound" description="Learned from your own posts.">
              <ChoicePill label="Language" choice="English" />
              <MemoryEntry look="tile" text="lowercase, short sentences" evidence="from 14 of your posts" maxLength={300} onSave={say("Saved")} onRemove={say("Removed")} />
              <AddPill onClick={say("Paste")}>Paste a post you wrote</AddPill>
            </MemoryCard>
          </MemoryColumns>
          <PostExamples title="You pick these, you pass on these">
            <PostExample text="i shipped something boring today" onOpen={say("Opened")} />
            <PostExample text="10X YOUR STARTUP" passed onOpen={say("Opened")} />
          </PostExamples>
        </Stack>
      </Section>
    </Stack>
  );
}
