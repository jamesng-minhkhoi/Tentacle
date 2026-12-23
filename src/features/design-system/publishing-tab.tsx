"use client";
import { useState } from "react";
import { CaptionBox, ComposerField, ComposerFooter, FreeSlot, MediaStrip, PostGrid, PostPreview, PostTile, QueueDay, QueueList, QueueRow, Section, StatusChip, ViewSwitch, WeekBar, WeekDay, WeekGrid, WeekPost } from "@/components/shared";
import { Button, ComposeDialog, Inline, Pill, Stack, TextButton } from "@/components/ui";

const words = "i used to start every morning in four different tabs. now it’s one.";
const here = "/design-system";
const nothing = () => undefined;

function ComposerExample() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(words);
  const preview = <PostPreview service="Threads" name="tentacle" avatarUrl={null} text={text} media={[]} index={0} onIndex={nothing} />;
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open the composer</Button>
      <ComposeDialog title="New post" open={open} onOpenChange={setOpen} preview={preview}>
        <ComposerField label="Goes to"><Inline gap={1.5}><Pill pressed>Threads</Pill><Pill pressed={false}>X</Pill></Inline></ComposerField>
        <ComposerField label="Media"><MediaStrip items={[]} selected={0} accept="image/png" onSelect={nothing} onAdd={nothing} onRemove={nothing} onMove={nothing} /></ComposerField>
        <ComposerField label="Caption" grow aside="Threads 69/500" problems={text ? [] : ["Write something first."]}><CaptionBox value={text} onChange={(e) => setText(e.target.value)} /></ComposerField>
        <ComposerFooter action={<Button variant="primary" onClick={() => setOpen(false)}>Add to queue</Button>}>Goes out <TextButton>today at 9:00</TextButton></ComposerFooter>
      </ComposeDialog>
    </>
  );
}

export function PublishingTab() {
  return (
    <Stack gap={12}>
      <Section title="Composer"><ComposerExample /></Section>
      <Section title="Queue">
        <QueueList>
          <QueueDay name="Today" date="December 17">
            <FreeSlot at="9:00" href={here} />
            <QueueRow at="18:30" href={here} text={words} title="Four tabs" detail="Confession · Threads" status={<StatusChip object="post" state="scheduled" />} />
            <QueueRow at="19:00" href={here} text={words} title="Four tabs" detail="Confession · Threads" problem="The picture is too big." status={<StatusChip object="post" state="failed" />} action={<Button>Retry</Button>} />
          </QueueDay>
        </QueueList>
      </Section>
      <Section title="Drafts and Sent">
        <PostGrid>
          <PostTile href={here} media={[]} text={words} title="Four tabs" detail="Confession · edited 2h ago" />
          <PostTile href={here} media={[]} text={words} title="Four tabs" detail="Dec 16, 9:00 · Threads" status={<StatusChip object="post" state="published" />} numbers="— views · 12 likes · 3 replies" />
        </PostGrid>
      </Section>
      <Section title="Calendar">
        <Stack>
          <Inline><ViewSwitch label="View" views={[{ label: "List", href: here, current: false }, { label: "Calendar", href: here, current: true }]} /></Inline>
          <WeekBar title="December 14 – 20" previousHref={here} nextHref={here} />
          <WeekGrid>
            <WeekDay name="Wed" day={16} when="past"><WeekPost href={here} text={words} title="Four tabs" at="9:00" past /></WeekDay>
            <WeekDay name="Thu" day={17} when="today"><WeekPost href={here} text={words} title="Four tabs" at="18:30" /></WeekDay>
            <WeekDay name="Fri" day={18} when="next" />
          </WeekGrid>
        </Stack>
      </Section>
    </Stack>
  );
}
