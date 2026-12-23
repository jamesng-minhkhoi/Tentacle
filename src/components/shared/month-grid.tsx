import type { ReactNode } from "react";
import { Button, Link, PostThumb, Tooltip } from "@/components/ui";
import type { MediaItem } from "@/lib/types";

const Arrow = ({ glyph, label }: { glyph: string; label: string }) => <><span aria-hidden>{glyph}</span><span className="sr-only">{label}</span></>;

/** The month on screen, with what it added up to on the right. */
export function MonthBar({ title, summary, previousHref, nextHref }: { title: string; summary?: string; previousHref: string; nextHref: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button href={previousHref}><Arrow glyph="←" label="Previous month" /></Button>
      <Button href={nextHref}><Arrow glyph="→" label="Next month" /></Button>
      <h2 className="pl-2 type-subheading !leading-[normal]">{title}</h2>
      {summary && <p className="ml-auto type-body text-secondary tabular-nums">{summary}</p>}
    </div>
  );
}

const columns = "grid grid-cols-[repeat(7,minmax(0,1fr))] gap-1";

/** Whole weeks, Monday first. */
export function MonthGrid({ names, children }: { names: string[]; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div aria-hidden className={`${columns} text-center type-small text-secondary`}>{names.map((name) => <span key={name}>{name}</span>)}</div>
      <ol className={`@container ${columns}`}>{children}</ol>
    </div>
  );
}

export function MonthDay({ day, label, when, outside, children }: {
  day: number; /** Read out loud, such as "December 17". */ label: string; when: "past" | "today" | "next"; /** Belongs to the month before or after. */ outside?: boolean; children?: ReactNode;
}) {
  const number = when === "today" ? "bg-primary text-canvas" : outside ? "text-secondary opacity-60" : "text-secondary";
  return (
    <li aria-current={when === "today" ? "date" : undefined}
      className={`flex min-h-[102px] min-w-0 flex-col items-center gap-1.5 rounded-md p-1.5 @2xl:flex-row @2xl:items-start ${when === "past" ? "bg-surface" : "bg-canvas shadow-[inset_0_0_0_1px_var(--border-default)]"}`}>
      <span className={`flex size-6 shrink-0 items-center justify-center rounded-full type-caption ${number}`}><span aria-hidden>{day}</span><span className="sr-only">{label}</span></span>
      <div className="flex min-w-0 flex-wrap justify-center gap-1.5 @2xl:justify-start @2xl:pt-1.5">{children}</div>
    </li>
  );
}

/** A post as a small picture. Under it: its time while it waits, its views once it is out. */
export function MonthPost({ href, media, text, label, note, tone = "quiet" }: {
  href: string; media?: MediaItem; text: string; /** Everything the picture is too small to say. */ label: string; note: string; tone?: "quiet" | "strong" | "danger";
}) {
  const color = { quiet: "text-secondary", strong: "text-primary", danger: "text-danger" }[tone];
  return (
    <Tooltip label={label}>
      <Link href={href} unstyled aria-label={label} className="focus-ring flex w-[34px] flex-col items-center gap-0.5 rounded-sm">
        <PostThumb media={media} text={text} size="month" />
        <span className={`type-micro whitespace-nowrap tabular-nums ${color}`}>{note}</span>
      </Link>
    </Tooltip>
  );
}
