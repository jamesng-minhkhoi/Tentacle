"use client";
import { useState } from "react";
import {
  BlankQuestion, ComposerField, ComposerFooter, FixFirst, FreeSlot, MediaStrip, MonthBar, MonthDay, MonthGrid, MonthPost, NotReady, PartText, PostGrid, PostTile, PostVerdict, PrivateNote, QueueDay, QueueList, QueueRow,
  Section, StatusChip, SentPost, ThreadEditor, ThreadMark, ThreadPart, Tip, ViewSwitch,
} from "@/components/shared";
import { Button, ComposeDialog, Inline, Pill, Popover, PopoverRow, Stack, TextButton } from "@/components/ui";
import { blanksIn, fillBlanks } from "@/lib/blanks";

const words = "i used to start every morning in four different tabs. now it’s one.";
const here = "/design-system";
const nothing = () => undefined;

const parts = ["check less. what can wait until Friday:", "1. yesterday's likes\n2. your store page", "look when you can act on it."];
const person = { name: "tentacle", avatarUrl: null };

function ComposerExample() {
  const [open, setOpen] = useState(false);
  const [first, setFirst] = useState("this week I stopped checking [what you stopped checking]. here’s what I noticed:");
  const blanks = blanksIn(first);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open the composer</Button>
      <ComposeDialog title="New post" size="write" open={open} onOpenChange={setOpen}>
        <ComposerField label="Goes to"><Inline gap={1.5}><Pill pressed>Threads</Pill><Pill pressed={false}>X</Pill></Inline></ComposerField>
        <ThreadEditor person={person} onAddPart={nothing} onAddLink={nothing}>
          <ThreadPart index={0} person={person} count={`${first.length}/500`} tools={[{ icon: "image", label: "Add media", name: "Add media to part 1", onClick: nothing }]} onMove={nothing}
            words={<PartText label="Part 1" value={first} onChange={setFirst} onSplit={nothing} onFocus={nothing} onBlank={nothing} />}
            below={blanks[0] && <BlankQuestion inset question="What did you stop checking this week?" count="Blank 1 of 1" onQuiet={nothing} onFill={(answer) => setFirst(fillBlanks(first, { [blanks[0]]: answer }))} />} />
          <ThreadPart index={1} person={person} source="from your answers" words={<PartText label="Part 2" value={parts[1]} onChange={nothing} onSplit={nothing} onFocus={nothing} onBlank={nothing} />} />
        </ThreadEditor>
        <ComposerFooter note={blanks.length > 0 && <NotReady after="to queue it.">1 blank</NotReady>} action={<Button variant="primary" disabled={blanks.length > 0} onClick={() => setOpen(false)}>Add to queue</Button>}>Goes out <TextButton>today at 9:00</TextButton></ComposerFooter>
      </ComposeDialog>
    </>
  );
}

function TimeExample() {
  const [open, setOpen] = useState(false);
  return (
    <Popover label="When it goes out" open={open} onOpenChange={setOpen} trigger={<Button>Pick a time</Button>}>
      <Stack gap={0}><PopoverRow note="Next free time" onClick={() => setOpen(false)}>Tomorrow at 18:30</PopoverRow><PopoverRow onClick={() => setOpen(false)}>Friday at 9:00</PopoverRow></Stack>
    </Popover>
  );
}

function ResultExample({ normal }: { normal: number | null }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>{normal === null ? "Open a result, too early" : "Open a result"}</Button>
      <PostVerdict title={normal === null ? "Too early to tell." : "This post got twice as many likes and replies as your normal post."} sent="Went out Friday, December 18 at 18:30 · Threads · 3 days ago" count={34} normal={normal}
        notes={["Likes, replies, reposts and quotes after 3 days. Not installs or sales."]} post={{ text: parts[0], parts: 3 }} hint="One post is a hint, not proof. A second one tells you more."
        open={open} onClose={() => setOpen(false)} action={<Button variant="primary" onClick={() => setOpen(false)}>Write another like this</Button>} />
    </>
  );
}

function SentExample() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open a sent post</Button>
      <SentPost title="Week 1" sent="Sent Monday, December 14 at 9:00 · Threads" parts={[words]} media={[]} open={open} onClose={() => setOpen(false)}
        numbers={[{ label: "views", value: "4,210" }, { label: "likes", value: "38" }, { label: "replies", value: "—" }]} links={[{ label: "Open on Threads", href: here }]} />
    </>
  );
}

export function PublishingTab() {
  return (
    <Stack gap={12}>
      <Section title="Composer">
        <Stack>
          <Inline><ComposerExample /><TimeExample /></Inline>
          <FixFirst title="this part is too long for Threads" actions={<Button>Split into 2 parts</Button>}>It has 612 of 500 characters.</FixFirst>
          <Tip>Your first line is long. Short ones are easier to stop for.</Tip>
          <Tip firm>Links in the first part often get fewer views. Put yours in the last part.</Tip>
          <PrivateNote>Only you can see this.</PrivateNote>
          <MediaStrip items={[]} onRemove={nothing} onMove={nothing} />
        </Stack>
      </Section>
      <Section title="Queue">
        <QueueList>
          <QueueDay name="Today" date="December 17">
            <FreeSlot at="9:00" href={here} />
            <QueueRow at="18:30" href={here} text={words} title="Four tabs" detail="Confession · Threads" status={<StatusChip object="post" state="scheduled" />} />
            <QueueRow at="19:00" href={here} text={words} title="Four tabs" detail="Confession · Threads" problem="The picture is too big." status={<StatusChip object="post" state="failed" />} action={<Button>Retry</Button>} />
            <QueueRow at="20:00" href={here} text={parts[0]} parts={3} title={parts[0]} detail="Thread with a list · Threads" status={<StatusChip object="post" state="scheduled" />} />
          </QueueDay>
        </QueueList>
      </Section>
      <Section title="Drafts">
        <PostGrid>
          <PostTile href={here} media={[]} text={words} title="Four tabs" detail="Confession · edited 2h ago" />
          <PostTile href={here} media={[]} text={parts[0]} parts={parts} title="check less" detail="Thread with a list · edited 1h ago" />
        </PostGrid>
        <ThreadMark parts={3} />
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
          <Inline><SentExample /><ResultExample normal={17} /><ResultExample normal={null} /></Inline>
        </Stack>
      </Section>
    </Stack>
  );
}
