"use client";
import { useState } from "react";
import { FormatCard, FormatGrid, FormatPreview, LearnedItem, LearnedPanel, LovedPostBox, RemixLayout, Section, SteerField, StepTrail, VariantCard, VariantRow, VariantsLoading } from "@/components/shared";
import { Stack, toast } from "@/components/ui";
import { formatTypes } from "@/lib/remix-rules";
import { starterFormats } from "@/lib/starter-formats";

export function RemixTab() {
  const [picked, setPicked] = useState(0);
  const [text, setText] = useState("");
  const [fact, setFact] = useState("It’s for people who run several small products alone");
  return (
    <Stack gap={12}>
      <Section title="Format cards" description="The whole card starts a remix. Remove shows on hover or focus.">
        <FormatGrid>
          {starterFormats.map((f) => (
            <FormatCard key={f.id} href="/design-system" name={f.name} detail={formatTypes[f.type]} why={f.why} onRemove={() => toast.show(`Removed ${f.name}`)}>
              <FormatPreview text={f.example} slot={f.hasImage ? "your screenshot" : undefined} />
            </FormatCard>
          ))}
        </FormatGrid>
      </Section>
      <Section title="Add posts you love"><LovedPostBox text={text} maxLength={2000} picture={null} onText={setText} onPicture={() => toast.show("Picture chosen")} /></Section>
      <Section title="Remix round">
        <Stack gap={6}>
          <StepTrail steps={[{ label: "Direction", state: "done", onOpen: () => toast.show("Back to Direction") }, { label: "Hook", state: "current" }, { label: "Look", state: "todo" }]} />
          <RemixLayout question="Same direction. Which hook would you say?" aside={(
            <LearnedPanel title="Learning about Tentacle" note="Each pick teaches it something.">
              <LearnedItem text={fact} source="Context · from your landing page" maxLength={200} onSave={setFact} onRemove={() => toast.show("Removed")} />
            </LearnedPanel>
          )}>
            <VariantRow>
              {starterFormats.slice(0, 3).map((f, i) => (
                <VariantCard key={f.id} name={f.name} why={formatTypes[f.type]} picked={picked === i} onPick={() => setPicked(i)}><FormatPreview size="variant" text={f.example} /></VariantCard>
              ))}
            </VariantRow>
            <SteerField placeholder="None of these? Say what you’re going for" maxLength={200} onSend={(words) => toast.show(words)} />
          </RemixLayout>
        </Stack>
      </Section>
      <Section title="Writing"><VariantsLoading label="Writing 3 hooks" /></Section>
    </Stack>
  );
}
