"use client";
import { BlankQuestion, FileDrop, FixFirst, MediaStrip, PartText, PickedLanguageNote, PictureLanguageNotice, ThreadEditor, ThreadPart, Tip, type PartTool } from "@/components/shared";
import { Button, Stack } from "@/components/ui";
import { questionFor } from "@/lib/blanks";
import { firstPartTip } from "@/lib/post-tips";
import { canThread } from "@/lib/thread";
import { countFor, listNames, type ChannelIssue } from "./post-checks";
import type { ComposerProps, ComposerState } from "./use-composer";
import type { KeyedPart } from "./use-parts";

const accept = "image/png,image/jpeg,image/webp,video/mp4,video/quicktime";
type Shared = { c: ComposerState; asks: Record<string, string>; /** Channels can't change on a post that is already in the queue. */ isPost: boolean; locked: boolean };

/** "Takes JPG only. Remove the other ones." as a title and the rest. */
const sentences = (text: string) => { const at = text.indexOf(". "); return at < 0 ? [text.replace(/\.$/, ""), ""] : [text.slice(0, at), text.slice(at + 2)]; };

function OverLimit({ c, issue, canSplit, isPost }: { c: ComposerState; issue: ChannelIssue; canSplit: boolean; isPost: boolean }) {
  const { channel, part, used = 0, limit = 0 } = issue;
  const text = c.post.parts[part]?.text ?? "";
  const fine = c.selected.filter((x) => x.id !== channel.id && !c.checks.issues.some((i) => i.channel.id === x.id && i.part === part));
  const room = countFor(text, fine, c.joined);
  const name = c.post.parts.length > 1 ? `part ${part + 1}` : "this post";
  return (
    <FixFirst title={`${name} is ${used - limit} over ${channel.label}’s limit of ${limit}`} actions={!isPost && c.selected.length > 1 && <Button onClick={() => c.turn(channel.id, false)}>Turn off {channel.label}</Button>}>
      {canSplit ? "Split it above" : "Make it shorter"}{!isPost && c.selected.length > 1 && `, or leave ${channel.label} out`}.{room && ` It fits on ${listNames(fine.map((x) => x.label))}, which allows ${room.limit}.`}
    </FixFirst>
  );
}

/** Problems that belong to a whole channel, so they sit above the post. */
export function ChannelFixes({ c, isPost }: { c: ComposerState; isPost: boolean }) {
  const { issues, off } = c.checks;
  const several = c.selected.length > 1;
  const others = listNames(c.selected.filter((x) => canThread(x.service)).map((x) => x.label));
  return (
    <>
      {off.map((x) => <FixFirst key={x.id} title={`${x.label} is disconnected`} actions={!isPost && several && <Button onClick={() => c.turn(x.id, false)}>Turn off {x.label}</Button>}>Reconnect it in Buffer{!isPost && ", or leave it out"}.</FixFirst>)}
      {issues.filter((i) => i.kind === "thread").map(({ channel }) => (
        <FixFirst key={channel.id} title={`${channel.label} can’t post a thread`}
          actions={isPost ? undefined : <><Button onClick={() => c.join(channel.id)}>Join into one post for {channel.label}</Button>{several && <Button onClick={() => c.turn(channel.id, false)}>Turn off {channel.label}</Button>}</>}>
          {isPost ? "Take the extra parts out, or remove it from the queue and join them there." : others && `Your ${others} version stays exactly as it is.`}
        </FixFirst>
      ))}
      {issues.filter((i) => i.kind !== "thread" && c.joined.includes(i.channel.id)).map((i) => <FixFirst key={i.channel.id + i.kind} title={sentences(i.text)[0]}>{sentences(i.text)[1]}</FixFirst>)}
    </>
  );
}

function tools(c: ComposerState, part: KeyedPart, index: number, pickFile: () => void): PartTool[] {
  const { parts, move, remove } = c.post;
  const name = parts.length > 1 ? ` part ${index + 1}` : "";
  return [
    { icon: "image" as const, label: "Picture", name: name ? `Add a picture to${name}` : "Add a picture", busy: c.uploading, onClick: pickFile },
    ...(index > 0 ? [{ icon: "arrow-up" as const, label: "Up", name: `Move${name} up`, onClick: () => move(index, index - 1) }] : []),
    ...(index < parts.length - 1 ? [{ icon: "arrow-down" as const, label: "Down", name: `Move${name} down`, onClick: () => move(index, index + 1) }] : []),
    ...(parts.length > 1 ? [{ icon: "trash" as const, label: "Remove", name: `Remove${name}`, onClick: () => remove(part.key) }] : []),
  ];
}

function PictureNotes({ c, part, index }: { c: ComposerState; part: KeyedPart; index: number }) {
  const missingHere = c.missing.filter((m) => part.media.some((item) => item.file === m.file));
  const showPicked = index === 0 && !missingHere.length && c.pickedExact && part.media.length > 0;
  return (
    <>
      {showPicked && <PickedLanguageNote language={c.language} />}
      {missingHere.map((item) => (
        <PictureLanguageNotice key={item.file} targetLanguage={c.language} usingLanguage={item.usingLanguage} busy={c.uploading}
          onAddVersion={(file) => void c.addMissingVersion(item, file)} onUseNoWords={() => c.useNoWordsVersion(item)} />
      ))}
    </>
  );
}

function PartBelow({ c, part, index, asks, isPost, canSplit }: Omit<Shared, "locked"> & { part: KeyedPart; index: number; canSplit: boolean }) {
  const { post: { asking, stopAsking, fill }, checks: { issues, blanks } } = c;
  const mine = issues.filter((i) => i.part === index && i.kind !== "thread" && !c.joined.includes(i.channel.id));
  const tip = index === 0 && c.selected.some((x) => canThread(x.service)) ? firstPartTip(part.text) : null;
  const asked = asking?.key === part.key && blanks.includes(asking.blank) ? asking.blank : null;
  return (
    <>
      <PictureNotes c={c} part={part} index={index} />
      {asked && <BlankQuestion key={asked} inset question={questionFor(asked, asks)} count={`Blank ${blanks.indexOf(asked) + 1} of ${blanks.length}`} quiet="Not now" onQuiet={stopAsking} onFill={(answer) => fill(asked, answer)} />}
      {mine.map((i) => (i.kind === "over" ? <OverLimit key={i.channel.id} c={c} issue={i} canSplit={canSplit} isPost={isPost} />
        : <FixFirst key={i.channel.id + i.text} title={sentences(i.text)[0]}>{sentences(i.text)[1]}</FixFirst>))}
      {tip && <Tip firm={tip.firm}>{tip.text}</Tip>}
    </>
  );
}

/** A post in the queue keeps its channels, so it only gets more parts when all of them can post a thread. */
const canGrow = (c: ComposerState, isPost: boolean, locked: boolean) => !locked && (!isPost || c.selected.every((x) => canThread(x.service) || c.joined.includes(x.id)));

/** Splitting is offered for a part that is too long, and for a long first part. */
function offersSplit(c: ComposerState, text: string, index: number) {
  if (!c.selected.some((x) => canThread(x.service))) return false;
  return c.checks.issues.some((i) => i.kind === "over" && i.part === index) || (index === 0 && firstPartTip(text) !== null);
}

function Part({ part, index, person, pickFile, ...shared }: Shared & { part: KeyedPart; index: number; person: { name: string; avatarUrl: string | null }; pickFile: () => void }) {
  const { c, locked, isPost } = shared;
  const { post } = c;
  const focused = post.current === part.key && !locked;
  const count = countFor(part.text, c.selected, c.joined);
  const canSplit = canGrow(c, isPost, locked) && offersSplit(c, part.text, index);
  const label = post.parts.length > 1 ? `Part ${index + 1} of ${post.parts.length}` : "Your post";
  return (
    <ThreadPart index={index} person={person} source={part.source} onMove={post.parts.length > 1 && !locked ? post.move : undefined}
      tools={focused ? tools(c, part, index, pickFile) : undefined} over={count?.over} count={count && !locked && (focused || count.near) ? count.label : undefined}
      words={<PartText label={label} value={part.text} locked={locked} autoFocus={focused} placeholder={index ? "Next part" : "What do you want to say?"} offerSplit={canSplit}
        onChange={(text) => post.setText(part.key, text)} onSplit={(at) => post.split(part.key, at)} onFocus={() => post.setCurrent(part.key)} onBlank={(blank) => post.ask(part.key, blank)} />}
      media={<MediaStrip items={part.media} locked={locked} onRemove={(i) => post.removeMedia(part.key, i)} onMove={(from, to) => post.moveMedia(part.key, from, to)} />}
      below={locked ? undefined : <PartBelow {...shared} part={part} index={index} canSplit={canSplit} />} />
  );
}

/** The post, written in the shape people will see it in. */
export function PartList({ c, data, channels, link, locked, isPost }: Pick<ComposerProps, "data" | "channels" | "link"> & Omit<Shared, "asks">) {
  const { post } = c;
  const person = c.selected.find((x) => x.service === "threads") ?? c.selected[0] ?? channels[0] ?? { name: "you", avatarUrl: null };
  const grows = canGrow(c, isPost, locked);
  const missing = link && !post.parts.some((p) => p.text.includes(link));
  return (
    <FileDrop accept={accept} label="Drop to add it to this part" onFiles={(files) => { if (!locked) void c.upload(files); }}>
      {(open) => (
        <Stack gap={0}>
          <ThreadEditor person={person} onAddPart={grows ? post.add : undefined} onAddLink={!locked && missing ? () => post.addLink(link) : undefined}>
            {post.parts.map((part, i) => <Part key={part.key} c={c} part={part} index={i} person={person} asks={data.asks} isPost={isPost} locked={locked} pickFile={open} />)}
          </ThreadEditor>
        </Stack>
      )}
    </FileDrop>
  );
}

