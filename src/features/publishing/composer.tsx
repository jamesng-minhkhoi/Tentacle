"use client";
import { ComposerField, ComposerFooter, LanguagePicker, NotReady } from "@/components/shared";
import { Button, ComposeDialog, IconButton, Inline, Link, Menu, Pill, Text, TextButton, type MenuItem } from "@/components/ui";
import { ChannelFixes, PartList } from "./part-list";
import { listNames } from "./post-checks";
import { TimePicker, timeNote } from "./time-picker";
import { useComposer, type ComposerProps, type ComposerState } from "./use-composer";

function ChannelField({ c, channels, accountsHref, productName, isPost }: { c: ComposerState; accountsHref: string; channels: ComposerProps["channels"]; productName: string; isPost: boolean }) {
  const picker = (
    <ComposerField label="Language">
      <LanguagePicker value={c.language} productLanguages={c.knownLanguages} productName={productName} disabled={isPost} onChange={c.changeLanguage} />
    </ComposerField>
  );
  if (!channels.length) return (
    <Inline gap={6} align="start">
      <ComposerField label="Goes to"><Text variant="small" tone="secondary">No accounts for this product yet. <Link href={accountsHref}>Pick one in this product&apos;s settings</Link>.</Text></ComposerField>
      {picker}
    </Inline>
  );
  return (
    <Inline gap={6} align="start">
      <ComposerField label="Goes to">
        <Inline gap={1.5}>
          {channels.map((x) => <Pill key={x.id} pressed={c.channelIds.includes(x.id)} icon={c.checks.broken.includes(x) ? "warning" : undefined} disabled={isPost} onClick={() => c.turn(x.id, !c.channelIds.includes(x.id))}>{x.label}</Pill>)}
        </Inline>
      </ComposerField>
      {picker}
    </Inline>
  );
}

/** The one reason the button is off. Null when it is on. */
function Missing({ c, props: { channels, data } }: { c: ComposerState; props: ComposerProps }) {
  const { blanks, broken, taken, hasContent } = c.checks;
  const after = data.mode === "post" ? "Close it and your changes go to Drafts." : "Close it and it stays in Drafts.";
  if (!hasContent) return "Write something to add it to the queue.";
  if (!channels.length) return <NotReady after={after}>this product has no accounts yet</NotReady>;
  if (!c.selected.length) return <NotReady after={after}>pick where it goes</NotReady>;
  if (broken.length) return <NotReady after={after}>{listNames(broken.map((x) => x.label))} {broken.length > 1 ? "need" : "needs"} a fix</NotReady>;
  if (blanks.length) return <NotReady after={after}><TextButton tone="danger" underline={false} onClick={c.post.askFirst}>fill in {blanks.length} {blanks.length > 1 ? "blanks" : "blank"} first</TextButton></NotReady>;
  if (taken) return <NotReady after={after}>that time is taken</NotReady>;
  return <NotReady after={after}>pick a time</NotReady>;
}

const actionLabels = { queue: "Add to queue", schedule: "Add to queue", now: "Post now" };

function Footer({ c, props }: { c: ComposerState; props: ComposerProps }) {
  const { data, zone, now } = props;
  if (data.state === "failed") {
    const canRetry = data.retryIds.length > 0;
    return <ComposerFooter action={canRetry && <Button variant="primary" loading={c.busy} onClick={c.retry}>Retry</Button>}><Text variant="small" tone="danger">{data.failure}</Text></ComposerFooter>;
  }
  if (data.state === "sending") return <ComposerFooter action={null}>Buffer hasn’t confirmed this post yet. Refresh the queue in a minute.</ComposerFooter>;
  const isPost = data.mode === "post";
  const time = { c, isPost, zone, now };
  return (
    <ComposerFooter note={c.checks.ready ? timeNote(time) : <Missing c={c} props={props} />}
      action={<Button variant="primary" loading={c.busy} disabled={!c.checks.ready || c.busy || c.uploading} onClick={isPost ? c.savePost : c.send}>{isPost ? "Save" : actionLabels[c.when.mode]}</Button>}>
      Goes out <TimePicker {...time} />
    </ComposerFooter>
  );
}

function rareActions(c: ComposerState, data: ComposerProps["data"]): MenuItem[] {
  if (data.mode !== "post") return c.draftId ? [{ label: "Delete draft", icon: "trash", danger: true, onSelect: c.removeDraft }] : [];
  // Unconfirmed posts can't be taken back yet, and posts made in Buffer are removed there.
  if (data.state === "sending" || data.id?.startsWith("buffer-")) return [];
  return [{ label: data.state === "failed" ? "Move to Drafts" : "Remove from queue", icon: "inbox", onSelect: c.unqueue }];
}

/** Write a new post, finish a draft, or change one that is waiting in the queue. Closing keeps the words in Drafts. */
export function Composer(props: ComposerProps) {
  const { data, channels } = props;
  const c = useComposer(props);
  const isPost = data.mode === "post";
  const locked = isPost && data.state !== "scheduled";
  const rare = rareActions(c, data);
  return (
    <ComposeDialog size="write" open={c.open} onOpenChange={(open) => { if (!open) c.close(); }} title={{ new: "New post", draft: "Draft", post: "Edit post" }[data.mode]}
      actions={rare.length > 0 && <Menu trigger={<IconButton icon="more" label="More" variant="quiet" />} items={rare} />}>
      <ChannelField c={c} channels={channels} accountsHref={props.accountsHref} productName={props.productName} isPost={isPost} />
      {!locked && c.checks.hasContent && <ChannelFixes c={c} isPost={isPost} />}
      <PartList c={c} data={data} channels={channels} link={props.link} locked={locked} isPost={isPost} />
      <Footer c={c} props={props} />
    </ComposeDialog>
  );
}
