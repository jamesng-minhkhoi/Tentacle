import type { ReactNode } from "react";
import { Button, Link, PostThumb } from "@/components/ui";
import type { MediaItem } from "@/lib/types";

const Arrow = ({ glyph, label }: { glyph: string; label: string }) => <><span aria-hidden>{glyph}</span><span className="sr-only">{label}</span></>;

export function WeekBar({ title, previousHref, nextHref }: { title: string; previousHref: string; nextHref: string }) {
  return (
    <div className="flex items-center gap-2">
      <Button href={previousHref}><Arrow glyph="←" label="Previous week" /></Button>
      <Button href={nextHref}><Arrow glyph="→" label="Next week" /></Button>
      <h2 className="pl-2 type-subheading !leading-[normal]">{title}</h2>
    </div>
  );
}

/** Seven days that reach the bottom of the screen. */
export function WeekGrid({ children }: { children: ReactNode }) {
  return <ol className="grid min-h-[588px] grid-cols-[repeat(7,minmax(0,1fr))] gap-1 lg:min-h-[calc(100dvh-212px)]">{children}</ol>;
}

export function WeekDay({ name, day, when, children }: { name: string; day: number; when: "past" | "today" | "next"; children?: ReactNode }) {
  return (
    <li aria-current={when === "today" ? "date" : undefined} className={`flex min-w-0 flex-col items-center gap-2 rounded-lg px-1 py-2.5 ${when === "past" ? "bg-surface" : "bg-canvas"}`}>
      <div className="flex items-center gap-1 type-small text-secondary">
        {name}<span className={`inline-flex size-7 items-center justify-center rounded-full ${when === "today" ? "bg-primary text-canvas" : ""}`}>{day}</span>
      </div>
      {children}
    </li>
  );
}

export function WeekPost({ href, external, media, text, title, at, past, failed }: {
  href?: string; external?: boolean; media?: MediaItem; text: string; title: string; at: string; past?: boolean; failed?: boolean;
}) {
  const look = `relative block aspect-[118/210] w-full max-w-[118px] rounded-md ${past ? "opacity-55" : ""}`;
  const body = (
    <>
      <PostThumb media={media} text={text} size="day" />
      <span className={`absolute top-1.5 left-1.5 rounded-full px-2 py-1 type-micro ${failed ? "bg-danger-bg text-danger" : "bg-canvas text-primary"}`}>{failed ? `${at} failed` : at}</span>
    </>
  );
  const label = `${title}, ${at}${failed ? ", failed" : ""}`;
  return href ? <Link href={href} external={external} unstyled aria-label={label} className={`focus-ring ${look}`}>{body}</Link> : <div role="img" aria-label={label} className={look}>{body}</div>;
}
