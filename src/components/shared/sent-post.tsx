"use client";
import { useState } from "react";
import { Button, ComposeDialog, Icon, PostThumb } from "@/components/ui";
import type { MediaItem } from "@/lib/types";
import { MediaDots } from "./post-tile";

export type SentPostProps = {
  title: string; /** "Sent Monday, December 14 at 9:00 · Threads" */ sent: string; /** Every part, in order. */ parts: string[]; media: MediaItem[];
  numbers: { label: string; value: string }[]; /** Where it can be seen, one per channel. */ links: { label: string; href: string }[];
};

/** A post that is already out: what it was, what it did, and where to see it. */
export function SentPost({ title, sent, parts, media, numbers, links, open, onClose }: SentPostProps & { open: boolean; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const picture = media[index] && (
    <div className="relative h-[388px] w-[218px] shrink-0 overflow-hidden rounded-card">
      <button type="button" aria-label={media.length > 1 ? `Show the next file, ${index + 1} of ${media.length} now` : "File 1 of 1"} onClick={() => setIndex((index + 1) % media.length)} className="focus-ring block size-full rounded-card -outline-offset-2">
        <PostThumb media={media[index]} size="fill" />
      </button>
      <MediaDots count={media.length} active={index} size="md" />
    </div>
  );
  return (
    <ComposeDialog title={title} size="post" open={open} onOpenChange={(next) => { if (!next) onClose(); }} preview={picture}>
      <p className="-mt-4 flex items-start gap-1.5 type-small text-secondary"><span className="shrink-0 text-success"><Icon name="check" size="sm" /></span>{sent}</p>
      <dl className="flex flex-wrap gap-x-9 gap-y-3">
        {numbers.map((n) => (
          <div key={n.label} className="flex flex-col-reverse">
            <dt className="type-caption text-secondary">{n.label}</dt>
            <dd className="type-heading tabular-nums">{n.value}</dd>
          </div>
        ))}
      </dl>
      {parts.map((text, i) => <p key={i} className="type-body break-words whitespace-pre-wrap">{text}</p>)}
      {links.length > 0 && <div className="mt-auto flex flex-wrap justify-end gap-2">{links.map((l) => <Button key={l.href} href={l.href} external>{l.label}</Button>)}</div>}
    </ComposeDialog>
  );
}
