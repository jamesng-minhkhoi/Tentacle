import type { ReactNode } from "react";
import { Link, PostThumb } from "@/components/ui";
import type { MediaItem } from "@/lib/types";
import { PartList } from "./words-card";

/** Shows that a post has several pictures, and which one is on screen. */
export function MediaDots({ count, active = 0, size = "sm" }: { count: number; active?: number; size?: "sm" | "md" }) {
  if (count < 2) return null;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-[6%] flex justify-center gap-1">
      {Array.from({ length: count }, (_, i) => <span key={i} className={`rounded-full bg-canvas ${size === "md" ? "size-2" : "size-1.5"} ${i === active ? "" : "opacity-45"}`} />)}
    </span>
  );
}

/** Four 218px columns at the design width. Other widths share the space evenly. */
export function PostGrid({ children }: { children: ReactNode }) {
  return <ul className="grid grid-cols-[repeat(auto-fill,minmax(212px,1fr))] gap-x-6.5 gap-y-8">{children}</ul>;
}

/** A post as a tall picture with its name below. The whole tile is the link. */
export function PostTile({ href, media, text, parts, title, detail }: {
  href: string; media: MediaItem[]; text: string; /** A thread shows its parts instead of a picture. */ parts?: string[]; title: string; detail: string;
}) {
  return (
    <li className="min-w-0">
      <Link href={href} unstyled className="focus-ring flex w-full flex-col gap-2.5 rounded-card text-primary">
        <span className="relative block h-97 w-full overflow-hidden rounded-card">
          {parts && parts.length > 1 ? <span className="block size-full rounded-card px-3.5 py-4.5 shadow-[inset_0_0_0_1px_var(--border-default)]"><PartList parts={parts} size="variant" /></span> : <PostThumb media={media[0]} text={text} size="tile" />}
          <MediaDots count={media.length} />
        </span>
        <span className="block">
          <span className="block truncate type-compact">{title}</span>
          <span className="mt-0.75 block truncate type-caption text-secondary">{detail}</span>
        </span>
      </Link>
    </li>
  );
}
