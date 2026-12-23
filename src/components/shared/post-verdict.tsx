"use client";
import type { ReactNode } from "react";
import { ComposeDialog, Link, PostThumb } from "@/components/ui";
import type { MediaItem } from "@/lib/types";
import { ThreadMark } from "./thread-editor";

/** Two amounts next to each other. The number is always written out. */
function Compare({ rows }: { rows: { label: string; value: number }[] }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <dl className="flex flex-col gap-2.5">
      {rows.map((row, i) => (
        <div key={row.label} className="grid grid-cols-[124px_1fr] items-center gap-3">
          <dt className="type-small text-primary">{row.label}</dt>
          <dd className="flex items-center gap-2.5 type-body !font-medium tabular-nums">
            <span aria-hidden className={`h-5.5 rounded-[6px] ${i ? "bg-chart-total" : "bg-chart-1"}`} style={{ width: `${(row.value / max) * 300}px` }} />
            {row.value.toLocaleString("en-US")}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export type PostVerdictProps = {
  /** The answer, in one sentence. */ title: string; /** "Went out Friday, December 18 at 18:30 · Threads · 3 days ago" */ sent: string;
  count: number; /** Null while there are too few posts to compare with. */ normal: number | null; /** What was counted, and what it is compared with. */ notes: string[];
  post: { text: string; parts: number; media?: MediaItem; /** "210 views · 20 likes · 6 replies" */ numbers?: string; href?: string };
  /** Says how sure this is, next to the one thing to do. */ hint: string;
};

/** How a post did next to the usual, a few days after it went out. */
export function PostVerdict({ title, sent, count, normal, notes, post, hint, action, open, onClose }: PostVerdictProps & { action: ReactNode; open: boolean; onClose: () => void }) {
  return (
    <ComposeDialog title={title} size="result" open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <p className="-mt-3.5 type-small text-secondary">{sent}</p>
      <div className="flex flex-col gap-3">
        {normal === null ? <p className="type-heading tabular-nums">{count.toLocaleString("en-US")}</p> : <Compare rows={[{ label: "This post", value: count }, { label: "Your normal post", value: normal }]} />}
        <p className="type-small !leading-[1.45] text-secondary">{notes.map((n) => <span key={n} className="block">{n}</span>)}</p>
      </div>
      <div className="relative flex items-center gap-3.5 rounded-tile py-2.5 pr-4 pl-2.5 shadow-[var(--shadow-hairline)]">
        {post.parts > 1 ? <ThreadMark parts={post.parts} /> : <PostThumb media={post.media} text={post.text} size="row" />}
        <div className="min-w-0 flex-1">
          {post.href ? <Link href={post.href} external unstyled className="line-clamp-3 type-body !leading-[1.4] break-words text-primary outline-none after:absolute after:inset-0 after:rounded-tile focus-visible:after:outline-2 focus-visible:after:outline-focus focus-visible:after:outline-solid">{post.text}</Link>
            : <p className="line-clamp-3 type-body !leading-[1.4] break-words">{post.text}</p>}
          {post.numbers && <p className="mt-1 type-caption text-secondary">{post.numbers}</p>}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="min-w-0 type-small !leading-[1.45] text-secondary">{hint}</p>{action}</div>
    </ComposeDialog>
  );
}
