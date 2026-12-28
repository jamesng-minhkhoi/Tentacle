"use client";
import { useState } from "react";
import { topicsFor } from "@/lib/topics";
import { TopicBoard, TopicLines, ToneTable, AddLine, EditablePart, ExamplePreview, FormatList, HoursChip, LanguageChip, LanguagePicker, PartComposer, PickedLanguageNote, PictureLanguageNotice, ScopeChip, Workbench, WritingDialog, WritingGroup, WritingRow, AddPill, AssetCard, AssetGrid, FileDrop, MemoryCard, MemoryColumns, MemoryEntry, MemoryLinkEntry, PlaceRow, PlaceTable, Section } from "@/components/shared";
import { Button, Checkbox, Inline, Stack, TextButton, toast } from "@/components/ui";

import { PlacesSample } from "./places-sample";
import { partsFor } from "@/lib/composer";
import { starterFormats } from "@/lib/starter-formats";

const card = { href: "/design-system", file: null, mime: null, menu: [{ label: "Remove", onSelect: () => toast.show("Removed") }] };
const say = (what: string) => () => toast.show(what);

/** Assets, Formats writing and Knowledge pieces, with sample content. */
export function MemoryTab() {
  return (
    <Stack gap={12}>
      <Section title="Places"><PlacesSample /></Section>
      <Section title="Languages"><LanguagesSample /></Section>
      <Section title="Knowledge and tone"><TopicSample /></Section>
      <Section title="Format composer"><ComposerSample /></Section>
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

function LanguagesSample() {
  const [lang, setLang] = useState("vi");
  const [langs, setLangs] = useState<string[] | null>(["en", "vi", "es", "fr"]);
  const [hours, setHours] = useState<{ from: string; to: string; zone: string | null } | null>({ from: "18:00", to: "21:00", zone: null });
  return (
    <Stack gap={4}>
      <Inline gap={3}>
        <LanguagePicker value={lang} productLanguages={["en", "vi", "es", "fr", "ja"]} productName="Demo" allowAll onChange={setLang} />
        <LanguageChip languages={["vi"]} productLanguages={["en", "vi"]} />
        <LanguageChip languages={langs} productLanguages={["en", "vi", "es", "fr", "ja"]} onChange={setLangs} />
        {hours && <HoursChip hours={hours} onChange={setHours} />}
      </Inline>
      <PickedLanguageNote language="vi" />
      <PictureLanguageNotice targetLanguage="es" usingLanguage="en" onAddVersion={say("Add")} onUseNoWords={say("No words")} />
    </Stack>
  );
}

function TopicSample() {
  const topics = topicsFor("app", "Demo");
  const [key, select] = useState("");
  const [search, setSearch] = useState("");
  const current = topics.find(t => t.id === key) ?? topics[0];
  const saved = async () => { toast.show("Saved"); return true; };
  return <>
    <TopicBoard product="Demo" topics={topics} current={current} lines={[]} kind="app" detail={Boolean(key)}
      onOpen={t => select(t?.id ?? "")} onKind={say("Changed")} onNew={saved} search={search} onSearch={setSearch}>
      <TopicLines current={current} lines={[]} search={search} focus={0} topics={topics} onBack={() => select("")}
        onDelete={say("Removed")} onAdd={saved} onFind={say("Looking")} finding={false} releases={[]} suggestions={[]}
        onDecide={saved} onEdit={saved} onRemove={say("Removed")} onWrite={say("Write")} href={() => "/design-system"} />
    </TopicBoard>
    <ToneTable channel="threads" items={[]} learning={false} onLearn={say("Learn")} onLimit={say("Changed")}
      onRemove={say("Removed")} onEdit={say("Changed")} onAdd={saved} />
  </>;
}

function ComposerSample() {
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<string[] | null>(null);
  const format = starterFormats[0];
  const [name, setName] = useState(format.name);
  const [part, setPart] = useState(partsFor(format)[0]);
  const formats = starterFormats.filter(f => f.channel === "threads");
  const href = () => "/design-system";
  const add = () => setOpen(true);
  return <>
    <Workbench product="Demo" href={href} channel="threads" library={false}>
      <FormatList rows={[{ format, href: href(), reason: "Example" }]} current={format.id} onCreate={say("New format")} creating={false} />
      <PartComposer name={name} reason="Example" status="Saved" onName={setName} onSave={say("Saved")} onRemove={say("Removed")}>
        <EditablePart part={part} count={1} index={0} places={null} onChange={patch => setPart({ ...part, ...patch })}
          onSave={say("Saved")} onMove={say("Moved")} onRemove={say("Removed")}>
          <AddLine label="Hook" onClick={add} />
        </EditablePart>
      </PartComposer>
      <ExamplePreview parts={[part]} product="demo" channel="threads" />
    </Workbench>
    <WritingGroup library part="hook" onAdd={add}>
      <WritingRow text="Ask a question" evidence="Example">
        <ScopeChip library formats={formats} scope={scope} onChange={setScope} />
      </WritingRow>
    </WritingGroup>
    {open && <WritingDialog part="hook" channel="Threads" formats={formats} current={format} max={300}
      onClose={() => setOpen(false)} onSave={async () => true} />}
  </>;
}
