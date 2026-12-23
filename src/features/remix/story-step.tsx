"use client";
import { useState } from "react";
import { NumberRow, PrivateNote, StoryBox, StoryPanel } from "@/components/shared";
import { Inline, Input, TextButton, type IconName } from "@/components/ui";
import { maxOwnNumber, maxStory, type MakerNumber } from "@/lib/maker-numbers";
import type { Story } from "@/lib/types";

const icons: Record<MakerNumber["id"], IconName> = { started: "dollar", stopped: "dollar", posts: "queue", shipped: "code" };

type Props = { story: Story | null; numbers: MakerNumber[]; busy: boolean; onNumber: (withNumber: boolean) => void; onTell: (story: Story) => void };

function WithoutNumber({ story, busy, onNumber, onTell }: Props) {
  return (
    <>
      <StoryPanel padded>
        <StoryBox label="What are you stuck on this week?" tall placeholder="Say it the way you’d tell a friend" note="Write a sentence first. Your words are all it uses." initial={story && !story.number ? story.text : ""} busy={busy} maxLength={maxStory}
          onWrite={(text) => onTell({ number: null, source: null, text })} />
      </StoryPanel>
      <PrivateNote>Only you can see this. Nothing is public until you queue the post.</PrivateNote>
      <Inline><TextButton disabled={busy} onClick={() => onNumber(true)}>Pick a number instead</TextButton></Inline>
    </>
  );
}

function WithNumber({ story, numbers, busy, onNumber, onTell }: Props) {
  const saved = numbers.find((n) => n.text === story?.number) ?? null;
  const [open, setOpen] = useState<string | null>(saved?.id ?? null);
  const [own, setOwn] = useState(story?.number && !saved ? story.number : "");
  const said = story?.text ?? "";
  const box = { label: "What happened?", title: "What happened?", note: "One or two plain sentences is enough.", busy, maxLength: maxStory };
  return (
    <>
      {numbers.length > 0 && (
        <StoryPanel>
          {numbers.map((n) => (
            <NumberRow key={n.id} icon={icons[n.id]} text={n.text} source={n.source} open={open === n.id} disabled={busy} onToggle={() => { setOwn(""); setOpen(open === n.id ? null : n.id); }}>
              <StoryBox {...box} initial={saved?.id === n.id ? said : ""} onWrite={(text) => onTell({ number: n.text, source: n.source, text })} />
            </NumberRow>
          ))}
        </StoryPanel>
      )}
      <Input aria-label="Type your own number" placeholder={numbers.length ? "Or type your own number" : "Type a number, like “3 people wrote to me”"} value={own} maxLength={maxOwnNumber} disabled={busy} onChange={(event) => { setOpen(null); setOwn(event.target.value); }} />
      {own.trim() && <StoryPanel padded><StoryBox {...box} initial={saved ? "" : said} onWrite={(text) => onTell({ number: own.trim(), source: "from you", text })} /></StoryPanel>}
      <PrivateNote>Only you can see these numbers. Nothing is public until you queue the post.</PrivateNote>
      <Inline><TextButton disabled={busy} onClick={() => onNumber(false)}>Write it without a number</TextButton></Inline>
    </>
  );
}

/** Asks what really happened, starting from a real number when there is one. */
export const StoryStep = ({ withNumber, ...props }: Props & { withNumber: boolean }) => (withNumber ? <WithNumber {...props} /> : <WithoutNumber {...props} />);
