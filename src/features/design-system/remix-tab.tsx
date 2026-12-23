"use client";
import { useState } from "react";
import {
  AppGroup, AppList, AppPlace, AppsCard, AppSearch, AppsLayout, FormatCard, FormatExample, FormatGrid, FormatPreview, LearnedItem, LearnedPanel, LineChoice, LovedPostBox, NumberRow, RemixLayout, Section, SteerField, StepTrail,
  StoryBox, StoryPanel, VariantCard, VariantRow, VariantsLoading, WordsCard,
} from "@/components/shared";
import { Pill, Stack, toast } from "@/components/ui";
import { evidenceFor } from "@/lib/format-evidence";
import { formatTypes } from "@/lib/remix-rules";
import { starterFormats } from "@/lib/starter-formats";

export function RemixTab() {
  const [picked, setPicked] = useState(0);
  const [text, setText] = useState("");
  const [line, setLine] = useState("1");
  const [number, setNumber] = useState(true);
  const [fact, setFact] = useState("It’s for people who run several small products alone");
  return (
    <Stack gap={12}>
      <Section title="Format cards" description="The whole card starts a remix. Remove shows on hover or focus.">
        <FormatGrid>
          {starterFormats.map((f) => (
            <FormatCard key={f.id} href="/design-system" name={f.name} {...evidenceFor(f, formatTypes[f.type])} onRemove={() => toast.show(`Removed ${f.name}`)}>
              <FormatExample label="Example" text={f.example} picture={f.type === "apps" ? "apps" : f.hasImage ? "screenshot" : undefined} />
            </FormatCard>
          ))}
        </FormatGrid>
      </Section>
      <Section title="Add posts you love"><LovedPostBox text={text} maxLength={2000} picture={null} onText={setText} onPicture={() => toast.show("Picture chosen")} /></Section>
      <Section title="Remix round">
        <Stack gap={6}>
          <StepTrail steps={[{ label: "Direction", state: "done", onOpen: () => toast.show("Back to Direction") }, { label: "First line", state: "current" }, { label: "Add a picture (optional)", state: "todo" }]} />
          <RemixLayout question="Which one feels most like Tentacle?" aside={(
            <LearnedPanel title="Learning about Tentacle" note="Each pick teaches it something.">
              <LearnedItem text={fact} source="Context · from your landing page" maxLength={200} onSave={setFact} onRemove={() => toast.show("Removed")} />
            </LearnedPanel>
          )}>
            <VariantRow>
              {starterFormats.slice(0, 2).map((f, i) => (
                <VariantCard key={f.id} name={f.name} why={formatTypes[f.type]} picked={picked === i} onPick={() => setPicked(i)}><WordsCard parts={f.example.split("\n\n")} /></VariantCard>
              ))}
              <VariantCard name="Words and picture" why="The picture step" picked={picked === 2} onPick={() => setPicked(2)}><FormatPreview text={starterFormats[0].example} /></VariantCard>
            </VariantRow>
            <LineChoice label="First line" value={line} onChange={setLine} lines={[{ id: "1", text: "one thing I stopped checking this week: [what you stopped checking]" }, { id: "2", text: "check less. what can wait until Friday:" }]} />
            <SteerField placeholder="None of these? Say what you’re going for" maxLength={200} onSend={(words) => toast.show(words)} />
          </RemixLayout>
        </Stack>
      </Section>
      <Section title="Writing"><VariantsLoading label="Writing 3 directions" /></Section>
      <Section title="Your story">
        <StoryPanel>
          <NumberRow icon="dollar" text="9 people started paying" source="from Revenue, this month" open={number} onToggle={() => setNumber(!number)}>
            <StoryBox label="What happened?" title="What happened?" note="One or two plain sentences is enough." busy={false} maxLength={600} onWrite={(words) => toast.show(words)} />
          </NumberRow>
        </StoryPanel>
      </Section>
      <Section title="Four apps">
        <AppsLayout card={<AppsCard line="4 apps I use every day" apps={[null, null, { name: "Tentacle", own: null }, null]} maxLength={80} disabled onLine={() => undefined} />}>
          <AppGroup title="Three apps you use" note="0 of 3">
            <AppSearch value="notes" results={[]} busy={false} onChange={() => undefined} onPick={() => undefined} />
            <AppList apps={[]} needed={3} onRemove={() => undefined} />
          </AppGroup>
          <AppPlace name="Tentacle" icon={null}><Pill tone="canvas" pressed>3rd</Pill></AppPlace>
        </AppsLayout>
      </Section>
    </Stack>
  );
}
