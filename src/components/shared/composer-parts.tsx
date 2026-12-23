"use client";
import { useId, type ReactNode } from "react";
import { Icon, PostThumb } from "@/components/ui";
import type { MediaItem } from "@/lib/types";

/** Label, control and what is wrong with it. `aside` sits at the end of the label line. */
export function ComposerField({ label, aside, problems = [], grow, children }: { label: string; aside?: ReactNode; problems?: string[]; grow?: boolean; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className={`flex flex-col gap-2 ${grow ? "flex-1" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <span id={id} className="type-small text-secondary">{label}</span>
        {aside && <span className="flex flex-wrap gap-x-3">{aside}</span>}
      </div>
      {children}
      <div role="alert" className="empty:hidden">
        {problems.map((text) => <p key={text} className="type-small text-danger">{text}</p>)}
      </div>
    </div>
  );
}

/** Last line of the form: when it goes out and what is still missing on the left, the one action on the right. */
export function ComposerFooter({ children, note, action }: { children?: ReactNode; note?: ReactNode; action: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <div className="min-w-0 flex-1 basis-60 type-small !leading-[1.45] text-secondary">
        {children && <div className="type-body !leading-[1.45] text-primary">{children}</div>}
        {note}
      </div>
      {action}
    </div>
  );
}

/** Why the button is off, said right beside it. */
export function NotReady({ children, after }: { children: ReactNode; after?: string }) {
  return <p role="status"><span className="font-medium text-danger">Not ready: {children}.</span> {after}</p>;
}

const small = "focus-ring flex size-6 items-center justify-center rounded-full bg-canvas text-primary shadow-[var(--shadow-hairline)] disabled:invisible";

/** A part's pictures in posting order. Hover or focus shows remove and move. */
export function MediaStrip({ items, locked, onRemove, onMove }: { items: MediaItem[]; locked?: boolean; onRemove: (index: number) => void; onMove: (from: number, to: number) => void }) {
  if (!items.length) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {items.map((item, i) => (
        <div key={`${item.file}-${i}`} className="group relative">
          <PostThumb media={item} size="media" alt={item.alt ?? `File ${i + 1} of ${items.length}`} />
          {!locked && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-end justify-between p-1 opacity-0 transition-opacity duration-(--duration-quick) ease-(--ease-smooth-out) group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100">
              <button type="button" aria-label={`Remove file ${i + 1}`} onClick={() => onRemove(i)} className={small}><Icon name="close" size="sm" /></button>
              <span className="flex w-full justify-between">
                <button type="button" aria-label={`Move file ${i + 1} earlier`} disabled={i === 0} onClick={() => onMove(i, i - 1)} className={small}><Icon name="arrow-left" size="sm" /></button>
                <button type="button" aria-label={`Move file ${i + 1} later`} disabled={i === items.length - 1} onClick={() => onMove(i, i + 1)} className={small}><Icon name="arrow-right" size="sm" /></button>
              </span>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
