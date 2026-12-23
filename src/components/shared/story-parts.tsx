"use client";
import { useId, useState, type ReactNode } from "react";
import { Button, Icon, Notice, type IconName } from "@/components/ui";

/** A real number and where it comes from. Opens to ask what happened. */
export function NumberRow({ icon, text, source, open, disabled, onToggle, children }: { icon: IconName; text: string; source: string; open: boolean; disabled?: boolean; onToggle: () => void; children: ReactNode }) {
  const id = useId();
  return (
    <div className="border-t border-border first:border-t-0">
      <button type="button" aria-expanded={open} aria-controls={id} disabled={disabled} onClick={onToggle} className="focus-ring flex min-h-14.5 w-full items-center gap-3 rounded-xs text-left type-body text-primary">
        <span className="flex w-5 shrink-0 justify-center text-secondary"><Icon name={icon} /></span>
        <span className="min-w-0 flex-1">{text}</span>
        <span className="type-small text-secondary">{source}</span>
        <span className={`flex shrink-0 text-secondary transition-transform duration-(--duration-fast) ease-(--ease-smooth-out) motion-reduce:transition-none ${open ? "rotate-90" : ""}`}><Icon name="chevron-right" /></span>
      </button>
      <div id={id} className="-mx-2"><Notice open={open}><div className="px-2 pb-4.5 pl-10">{children}</div></Notice></div>
    </div>
  );
}

/** Asks what really happened, in the owner's own words. */
export function StoryBox({ label, title, initial = "", placeholder, tall, note, busy, maxLength, onWrite }: {
  label: string; /** Shown above the box. Without it the page's question is the label. */ title?: string; initial?: string; placeholder?: string; tall?: boolean; note: string; busy: boolean; maxLength: number; onWrite: (text: string) => void;
}) {
  const [text, setText] = useState(initial);
  const ready = text.trim().length > 0;
  return (
    <form onSubmit={(event) => { event.preventDefault(); if (ready && !busy) onWrite(text.trim()); }} className="flex flex-col gap-3">
      <label className="flex flex-col gap-2 type-body text-primary">
        {title}
        <textarea aria-label={title ? undefined : label} value={text} maxLength={maxLength} placeholder={placeholder} disabled={busy} onChange={(event) => setText(event.target.value)}
          className={`focus-ring w-full resize-y rounded-tile bg-canvas px-3.5 py-3 type-body text-primary shadow-[var(--input-shadow)] placeholder:text-secondary ${tall ? "h-30" : "h-19"}`} />
      </label>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="type-small text-secondary">{note}</span>
        <Button type="submit" variant="primary" loading={busy} disabled={!ready}>Write the story</Button>
      </div>
    </form>
  );
}
