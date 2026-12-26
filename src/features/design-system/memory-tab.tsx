"use client";
import { AddPill, AssetCard, AssetGrid, FileDrop, MemoryCard, MemoryColumns, MemoryEntry, MemoryLinkEntry, PlaceRow, PlaceTable, Section } from "@/components/shared";
import { Button, Checkbox, Inline, Stack, TextButton, toast } from "@/components/ui";

const card = { href: "/design-system", file: null, mime: null, menu: [{ label: "Remove", onSelect: () => toast.show("Removed") }] };
const say = (what: string) => () => toast.show(what);

/** Assets, Formats writing and Knowledge pieces, with sample content. */
export function MemoryTab() {
  return (
    <Stack gap={12}>
      <Section title="Asset cards" description="The card is the link. Its menu shows on hover or focus.">
        <AssetGrid>
          <AssetCard {...card} name="My desk at 1am" detail="Your photo" kind="photo" text={null} />
          <AssetCard {...card} name="App screenshot" detail="Screenshot" kind="screenshot" text={null} />
        </AssetGrid>
      </Section>
      <Section title="File drop" description="Drop files anywhere on the window, or choose them.">
        <FileDrop accept="image/*" label="Drop files" onFiles={(files) => toast.show(`${files.length} files`)}>
          {(open) => <Button onClick={open}>Choose files</Button>}
        </FileDrop>
      </Section>
      <Section title="Memory cards" description="Click the words to fix them. Remove shows on hover or focus.">
        <Stack gap={5}>
          <MemoryColumns cols={3}>
            <MemoryCard title="What’s true" description="Facts posts can use" action={<TextButton underline={false} onClick={say("Add")}>+ Add</TextButton>}>
              <MemoryEntry text="Runs locally, on your Mac" evidence="You added this" maxLength={300} onSave={say("Saved")} onRemove={say("Removed")} />
              <MemoryEntry readOnly text="500 characters and 5 links at most" evidence="Threads limit" />
            </MemoryCard>
            <MemoryCard title="What’s new" description="Releases people would notice">
              <MemoryLinkEntry href="/design-system" text="New Home header and four-tab bar" evidence="From Development" onRemove={say("Removed")} />
              <AddPill onClick={say("Learn")}>Learn my voice</AddPill>
            </MemoryCard>
            <MemoryCard title="Where to post" description="Only Reddit needs this" action={<TextButton underline={false} onClick={say("Add")}>+ Add</TextButton>}>
              <PlaceTable>
                <PlaceRow name="r/iosapps" goodScore={20} removedPct={50} onRemove={say("Removed")} />
                <PlaceRow name="r/buildinpublic" goodScore={4} removedPct={11} onRemove={say("Removed")} />
                <PlaceRow name="r/cats" goodScore={null} removedPct={null} onRemove={say("Removed")} />
              </PlaceTable>
            </MemoryCard>
          </MemoryColumns>
          <Inline gap={2}>
            <Checkbox variant="pill" label="Threads" defaultChecked />
            <Checkbox variant="pill" label="Reddit" />
          </Inline>
        </Stack>
      </Section>
    </Stack>
  );
}
