"use client";
import { useState } from "react";
import { CaptionBox, ComposerField, ComposerFooter, FreeSlot, MediaStrip, MonthBar, MonthDay, MonthGrid, MonthPost, PostGrid, PostPreview, PostTile, QueueDay, QueueList, QueueRow, Section, StatusChip, SentPost, ViewSwitch } from "@/components/shared";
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

function SentExample() {
  const [open, setOpen] = useState(false);
  return (
    <Inline>
      <Button onClick={() => setOpen(true)}>Open a sent post</Button>
      <SentPost title="Week 1" sent="Sent Monday, December 14 at 9:00 · Threads" text={words} media={[]} open={open} onClose={() => setOpen(false)}
        numbers={[{ label: "views", value: "4,210" }, { label: "likes", value: "38" }, { label: "replies", value: "—" }]} links={[{ label: "Open on Threads", href: here }]} />
    </Inline>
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
      <Section title="Drafts">
        <PostGrid>
          <PostTile href={here} media={[]} text={words} title="Four tabs" detail="Confession · edited 2h ago" />
        </PostGrid>
      </Section>
      <Section title="Calendar">
        <Stack>
          <Inline><ViewSwitch label="View" views={[{ label: "List", href: here, current: false }, { label: "Calendar", href: here, current: true }]} /></Inline>
          <MonthBar title="December 2026" summary="1 sent this month · 4.2K views" previousHref={here} nextHref={here} />
          <MonthGrid names={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]}>
            <MonthDay day={14} label="December 14" when="past"><MonthPost href={here} text={words} label="Four tabs, sent at 9:00, 4.2K views" note="4.2K" tone="strong" /></MonthDay>
            <MonthDay day={15} label="December 15" when="past"><MonthPost href={here} text={words} label="Four tabs, didn’t go out at 9:00" note="Failed" tone="danger" /></MonthDay>
            <MonthDay day={16} label="December 16" when="past" />
            <MonthDay day={17} label="December 17" when="today"><MonthPost href={here} text={words} label="Four tabs, 18:30, Threads" note="18:30" /></MonthDay>
            <MonthDay day={18} label="December 18" when="next" />
          </MonthGrid>
          <SentExample />
        </Stack>
      </Section>
    </Stack>
  );
}
