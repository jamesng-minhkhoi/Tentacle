"use client";
import { useId, useState, type ReactNode } from "react";
import { Icon, Link, Notice, PostThumb } from "@/components/ui";
import type { MediaItem } from "@/lib/types";
import { AppTile } from "./app-picker";
import { PartList } from "./words-card";

const texts = ["text-[15.7px] leading-[1.25]", "text-[13.1px] leading-[1.4]", "text-[11px] leading-[1.35]"];
const step = (text: string) => (text.length <= 110 ? 0 : text.length <= 260 ? 1 : 2);

/** A post as a tall card: its words, then its picture. Longer words are set smaller. */
export function FormatPreview({ text, media, whole }: { text: string; media?: MediaItem | null; /** Shows the entire picture, for quote cards with words to read. */ whole?: boolean }) {
  return (
    <span className="relative flex h-full min-h-97 w-[218px] flex-col overflow-hidden rounded-card bg-canvas text-left text-ink shadow-[inset_0_0_0_1px_var(--border-default)]">
      <span className={`block min-h-0 overflow-hidden px-[9%] pt-[13%] pb-[8%] font-medium break-words whitespace-pre-line ${texts[step(text)]}`}>{text}</span>
      {media && (
        <span className={`mx-[6%] mb-[12%] block min-h-[28%] flex-1 overflow-hidden rounded-sm ${whole ? "[&_img]:object-contain [&_img]:object-top" : ""}`}>
          <PostThumb media={media} size="fill" />
        </span>
      )}
    </span>
  );
}

/** What a format looks like, in readable type. Says "Example", because nobody posted these words. */
export function FormatExample({ label, text, media, picture }: { /** "Example", "Yours to fill in", or "Saved" for a post someone else wrote. */ label: string; text: string; media?: MediaItem | null; /** What sits below the words when there is no saved picture. */ picture?: "apps" | "screenshot" }) {
  const parts = text.split("\n\n");
  const isTemplate = label === "Example" || label === "Yours to fill in";
  return (
    <span className="relative flex h-51 flex-col gap-2.5 overflow-hidden rounded-tile bg-canvas px-4 pt-3.5 pb-4 text-left shadow-[inset_0_0_0_1px_var(--border-default)]">
      <span className="type-caption text-secondary">{label}</span>
      <span className={`block min-h-0 overflow-hidden ${media || picture ? "shrink-0" : ""}`}><PartList parts={isTemplate ? parts : [text]} size="example" /></span>
      {media ? <span className="block min-h-0 flex-1 overflow-hidden rounded-thumb"><PostThumb media={media} size="fill" /></span>
        : picture === "screenshot" ? <span className="flex min-h-0 flex-1 items-center justify-center rounded-thumb border-[1.5px] border-dashed border-dashed-strong bg-surface type-label text-neutral">your screenshot</span>
        : picture === "apps" && <span className="flex h-18 items-center justify-between rounded-thumb bg-tile-blue px-3"><AppTile size="sm" icon="posts" /><AppTile size="sm" icon="calendar" /><AppTile size="sm" letter="T" /><AppTile size="sm" icon="music" /></span>}
    </span>
  );
}

/** Four 226px columns at the design width. */
export function FormatGrid({ children }: { children: ReactNode }) {
  return <ul className="grid grid-cols-[repeat(auto-fill,226px)] items-start gap-x-4 gap-y-6">{children}</ul>;
}

/** The whole card starts a post when `href` is given. The reason opens the numbers behind it. Remove shows on hover or focus. */
export function FormatCard({ href, name, what, reason, numbers, onRemove, children }: { href?: string; name: string; what: string; reason: string; numbers?: string; onRemove: () => void; children: ReactNode }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const body = (
    <>
      {children}
      <span className="block">
        <span className="block truncate type-body">{name}</span>
        {what && <span className="mt-0.5 block type-small !leading-[1.4] text-secondary">{what}</span>}
      </span>
    </>
  );
  return (
    <li className="group relative flex w-full flex-col">
      {href ? (
        <Link href={href} unstyled className="focus-ring flex flex-col gap-2.5 rounded-tile text-primary" aria-label={what ? `Write a post: ${name}. ${what}` : `Write a post: ${name}`}>
          {body}
        </Link>
      ) : (
        <div className="flex flex-col gap-2.5 rounded-tile text-primary">{body}</div>
      )}
      {numbers ? (
        <>
          <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} className="focus-ring mt-0.5 flex min-h-7 items-center gap-1.5 self-start rounded-xs text-left type-label text-primary">
            {reason}
            <span className={`flex text-secondary transition-transform duration-(--duration-fast) ease-(--ease-smooth-out) motion-reduce:transition-none ${open ? "rotate-180" : ""}`}><Icon name="chevron-down" size="sm" /></span>
          </button>
          <div id={id}><Notice open={open}><p className="mt-1.5 rounded-md bg-surface px-3 py-2.5 type-small !leading-[1.45] text-primary">{numbers}</p></Notice></div>
        </>
      ) : <p className="mt-1.5 type-small !leading-[1.4] text-secondary">{reason}</p>}
      <button type="button" aria-label={`Remove ${name}`} onClick={onRemove}
        className="focus-ring absolute top-2 right-2 flex size-7 items-center justify-center rounded-full bg-canvas text-secondary opacity-0 shadow-[var(--shadow-hairline)] transition-opacity duration-(--duration-quick) ease-(--ease-smooth-out) group-hover:opacity-100 hover:text-primary focus-visible:opacity-100">
        <Icon name="close" size="sm" />
      </button>
    </li>
  );
}
