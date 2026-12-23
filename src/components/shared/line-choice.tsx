"use client";
import { useId, type ReactNode } from "react";
import { Icon } from "@/components/ui";
import { BlankText } from "./blanks";

/** Pick one line out of a few. One is always picked. */
export function LineChoice({ label, lines, value, disabled, onChange }: { label: string; lines: { id: string; text: string }[]; value: string | null; disabled?: boolean; onChange: (id: string) => void }) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label={label} className="rounded-lg bg-surface px-6 py-1">
      {lines.map((line) => (
        <label key={line.id} className="flex min-h-18 cursor-pointer items-center gap-3.5 border-t border-border py-3.5 first:border-t-0 has-disabled:cursor-default">
          <input type="radio" name={name} value={line.id} checked={value === line.id} disabled={disabled} onChange={() => onChange(line.id)} className="peer sr-only" />
          <span aria-hidden className="flex size-5.5 shrink-0 items-center justify-center rounded-full bg-canvas text-canvas shadow-[inset_0_0_0_1px_var(--bg-switch-off)] transition-colors duration-(--duration-quick) ease-(--ease-smooth-out) peer-checked:bg-primary peer-checked:shadow-none peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus peer-focus-visible:outline-solid"><Icon name="tick" size="sm" /></span>
          <span className="min-w-0 type-lead !leading-[1.5] break-words text-primary"><BlankText text={line.text} /></span>
        </label>
      ))}
    </div>
  );
}

/** A grey panel around rows or a form. */
export function StoryPanel({ children, padded }: { children: ReactNode; /** Holds a form instead of rows. */ padded?: boolean }) {
  return <div className={`rounded-lg bg-surface px-6 ${padded ? "py-5" : "py-1"}`}>{children}</div>;
}
