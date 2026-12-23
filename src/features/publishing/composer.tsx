"use client";
import { useState } from "react";
import { CaptionBox, ComposerField, ComposerFooter, MediaStrip, PostPreview } from "@/components/shared";
import { Button, ComposeDialog, IconButton, Inline, Input, Link, Menu, Pill, Text, TextButton, type MenuItem } from "@/components/ui";
import { countText, textLimit } from "@/lib/threads-limits";
import { formatWhen, fromInputTime, localZone, toInputTime } from "@/lib/when";
import { useComposer, type ComposerProps } from "./use-composer";

const accept = "image/png,image/jpeg,image/webp,video/mp4,video/quicktime";
type State = ReturnType<typeof useComposer>;

function ChannelField({ c, channels, accountsHref, locked, onPreview }: { c: State; accountsHref: string; channels: ComposerProps["channels"]; locked: boolean; onPreview: (id: string) => void }) {
  if (!channels.length) {
    return (
      <ComposerField label="Goes to">
        <Text variant="small" tone="secondary">No channels for this product yet. <Link href={accountsHref}>Pick one in this product&apos;s settings</Link>. You can still save a draft.</Text>
      </ComposerField>
    );
  }
  const toggle = (id: string) => {
    const on = !c.channelIds.includes(id);
    c.setChannelIds(on ? [...c.channelIds, id] : c.channelIds.filter((x) => x !== id));
    if (on) onPreview(id);
  };
  const problems = c.selected.length ? c.problems.channels : ["Pick at least one channel."];
  return (
    <ComposerField label="Goes to" problems={locked ? [] : problems}>
      <Inline gap={1.5}>{channels.map((x) => <Pill key={x.id} pressed={c.channelIds.includes(x.id)} disabled={locked} onClick={() => toggle(x.id)}>{x.label}</Pill>)}</Inline>
    </ComposerField>
  );
}

function CaptionField({ c, locked, previewId, onPreview }: { c: State; locked: boolean; previewId?: string; onPreview: (id: string) => void }) {
  const counters = c.selected.map((x) => {
    const limit = textLimit(x.service);
    const used = countText(x.service, c.caption);
    return (
      <TextButton key={x.id} underline={c.selected.length > 1 && x.id === previewId} tone={limit !== null && used > limit ? "danger" : "secondary"}
        aria-pressed={x.id === previewId} aria-label={`${x.label}: ${used} of ${limit ?? "any"}. Show this preview`} onClick={() => onPreview(x.id)}>
        {x.label} {used}{limit !== null && `/${limit}`}
      </TextButton>
    );
  });
  return (
    <ComposerField label="Caption" grow aside={counters.length ? counters : undefined} problems={locked ? [] : c.problems.caption}>
      <CaptionBox value={c.caption} readOnly={locked} autoFocus={!locked} invalid={c.problems.caption.length > 0} onChange={(e) => c.setCaption(e.target.value)} />
    </ComposerField>
  );
}

function GoesOut({ c, isPost, zone, now }: { c: State; isPost: boolean; zone: string; now: number }) {
  const [picking, setPicking] = useState(false);
  const { when, nextSlot } = c;
  const next = nextSlot === null ? null : formatWhen(nextSlot, now, zone);
  const label = { queue: next ?? "in the next free slot", now: "now", schedule: when.mode === "schedule" && when.dueAt ? formatWhen(when.dueAt, now, zone) : "at a time you pick" }[when.mode];
  const choose = (value: State["when"], pick = false) => { c.setWhen(value); setPicking(pick); };
  const items: MenuItem[] = [
    ...(isPost && nextSlot === null ? [] : [{ label: next ? `Next free slot, ${next}` : "Next free slot", onSelect: () => choose(isPost ? { mode: "schedule", dueAt: nextSlot } : { mode: "queue" }) }]),
    { label: "Pick a time", onSelect: () => choose({ mode: "schedule", dueAt: (when.mode === "schedule" ? when.dueAt : null) ?? nextSlot }, true) },
    ...(isPost ? [] : [{ label: "Post now", onSelect: () => choose({ mode: "now" }) }]),
  ];
  return (
    <>
      Goes out <Menu trigger={<TextButton>{label}</TextButton>} items={items} />
      {picking && when.mode === "schedule" && (
        <Input type="datetime-local" aria-label={`Date and time in ${zone}`} min={toInputTime(now, zone)} value={when.dueAt ? toInputTime(when.dueAt, zone) : ""}
          onChange={(e) => c.setWhen({ mode: "schedule", dueAt: fromInputTime(e.target.value, zone) })} />
      )}
      {picking && zone !== localZone() && `${zone} time`}
    </>
  );
}

const actionLabels = { queue: "Add to queue", schedule: "Schedule", now: "Post now" };

function Footer({ c, props }: { c: State; props: ComposerProps }) {
  const { data, channels, zone, now } = props;
  const idle = !c.busy && !c.uploading;
  if (data.state === "failed") {
    const canRetry = data.retryIds.length > 0;
    return <ComposerFooter action={canRetry && <Button variant="primary" loading={c.busy} onClick={c.retry}>Retry</Button>}><Text variant="small" tone="danger">{data.failure}</Text></ComposerFooter>;
  }
  if (data.state === "sending") return <ComposerFooter action={null}>Buffer hasn’t confirmed this post yet. Refresh the queue in a minute.</ComposerFooter>;
  if (!channels.length) return <ComposerFooter action={<Button variant="primary" loading={c.busy} disabled={!c.hasContent || !idle} onClick={c.keepAsDraft}>Save draft</Button>}>{null}</ComposerFooter>;
  const isPost = data.mode === "post";
  return (
    <ComposerFooter action={<Button variant="primary" loading={c.busy} disabled={c.blocked || !idle} onClick={isPost ? c.savePost : c.send}>{isPost ? "Save" : actionLabels[c.when.mode]}</Button>}>
      <GoesOut c={c} isPost={isPost} zone={zone} now={now} />
    </ComposerFooter>
  );
}

function rareActions(c: State, data: ComposerProps["data"]): MenuItem[] {
  if (data.mode !== "post") return c.draftId ? [{ label: "Delete draft", icon: "trash", danger: true, onSelect: c.removeDraft }] : [];
  // Unconfirmed posts can't be taken back yet, and posts made in Buffer are removed there.
  if (data.state === "sending" || data.id?.startsWith("buffer-")) return [];
  return [{ label: data.state === "failed" ? "Move to Drafts" : "Remove from queue", icon: "inbox", onSelect: c.unqueue }];
}

function Preview({ c, shown, index, onIndex }: { c: State; shown?: ComposerProps["channels"][number]; index: number; onIndex: (index: number) => void }) {
  const { label = "Threads", name = "you", avatarUrl = null } = shown ?? {};
  return <PostPreview service={label} name={name} avatarUrl={avatarUrl} text={c.caption} media={c.media} index={index} onIndex={onIndex} />;
}

/** Write a new post, finish a draft, or change one that is waiting in the queue. */
export function Composer(props: ComposerProps) {
  const { data, channels } = props;
  const c = useComposer(props);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const isPost = data.mode === "post";
  const locked = isPost && data.state !== "scheduled";
  const shown = c.selected.find((x) => x.id === previewId) ?? c.selected[0] ?? channels[0];
  const at = Math.min(index, Math.max(0, c.media.length - 1));

  const move = (from: number, to: number) => {
    c.setMedia((all) => { const next = [...all]; next.splice(to, 0, ...next.splice(from, 1)); return next; });
    setIndex(to);
  };
  const rare = rareActions(c, data);

  return (
    <ComposeDialog open={c.open} onOpenChange={(open) => { if (!open) c.close(); }} title={{ new: "New post", draft: "Draft", post: "Edit post" }[data.mode]}
      actions={rare.length > 0 && <Menu trigger={<IconButton icon="more" label="More" variant="quiet" />} items={rare} />}
      preview={<Preview c={c} shown={shown} index={at} onIndex={setIndex} />}>
      <ChannelField c={c} channels={channels} accountsHref={props.accountsHref} locked={isPost} onPreview={setPreviewId} />
      <ComposerField label="Media" problems={locked || !c.hasContent ? [] : c.problems.media}>
        <MediaStrip items={c.media} selected={at} busy={c.uploading} locked={locked} accept={accept} onSelect={setIndex} onAdd={c.upload} onMove={move}
          onRemove={(i) => c.setMedia((all) => all.filter((_, x) => x !== i))} />
      </ComposerField>
      <CaptionField c={c} locked={locked} previewId={shown?.id} onPreview={setPreviewId} />
      <Footer c={c} props={props} />
    </ComposeDialog>
  );
}
