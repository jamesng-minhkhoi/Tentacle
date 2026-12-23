"use client";
import { useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/ui";

export function LearnedPanel({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return (
    <aside aria-label={title} className="flex min-w-0 flex-1 flex-col gap-2.5 self-stretch rounded-row bg-surface p-4 min-[1240px]:max-w-[420px] min-[1240px]:self-start">
      <h2 className="type-body text-primary">{title}</h2>
      {children}
      {note && <p className="rounded-tile border border-dashed border-(color:--border-dashed) px-3 py-3.5 type-caption !leading-[1.4] text-secondary">{note}</p>}
    </aside>
  );
}

const words = "block w-full rounded-xs text-left type-small !leading-[1.35] break-words text-primary";

/** One learned thing. Click it to fix it: Enter or clicking away saves, Escape puts it back. */
export function LearnedItem({ text, source, maxLength, disabled, onSave, onRemove }: { text: string; source: string; maxLength: number; disabled?: boolean; onSave: (text: string) => void; onRemove: () => void }) {
  const [editing, setEditing] = useState(false);
  const cancelled = useRef(false);
  return (
    <div className="group relative rounded-tile bg-canvas p-3 shadow-[var(--shadow-hairline)]">
      {editing ? (
        <textarea autoFocus aria-label="Fix what was learned" defaultValue={text} maxLength={maxLength} rows={1}
          onFocus={() => { cancelled.current = false; }}
          onBlur={(event) => {
            const next = event.target.value.trim();
            setEditing(false);
            if (!cancelled.current && next && next !== text) onSave(next);
          }}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing || (event.key !== "Enter" && event.key !== "Escape")) return;
            cancelled.current = event.key === "Escape";
            event.preventDefault();
            event.currentTarget.blur();
          }}
          className={`focus-ring field-sizing-content resize-none bg-transparent ${words}`} />
      ) : (
        <button type="button" disabled={disabled} onClick={() => setEditing(true)} className={`focus-ring cursor-text ${words}`}>{text}</button>
      )}
      <p className="mt-1.25 type-micro text-secondary">{source}</p>
      <button type="button" aria-label={`Remove: ${text}`} disabled={disabled} onClick={onRemove}
        className="focus-ring absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full bg-canvas text-secondary opacity-0 shadow-[var(--shadow-hairline)] transition-opacity duration-(--duration-quick) ease-(--ease-smooth-out) group-hover:opacity-100 hover:text-primary focus-visible:opacity-100 disabled:hidden">
        <Icon name="close" size="sm" />
      </button>
    </div>
  );
}
