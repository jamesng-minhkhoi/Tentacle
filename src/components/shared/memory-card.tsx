"use client";
import { useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Icon, Spinner } from "@/components/ui";

const cards = {
  sm: { box: "p-4.5", title: "text-[17px]", description: "mt-0.75 mb-1 type-caption" },
  md: { box: "flex flex-col gap-4 p-5.5", title: "type-subheading !leading-[normal]", description: "mt-1 type-small" },
};
const entries = {
  line: { box: "border-b border-border py-2.75", text: "type-compact", evidence: "mt-0.75" },
  tile: { box: "rounded-tile bg-surface px-4 py-3.5", text: "type-body !leading-[1.4]", evidence: "mt-1.5" },
};

export function MemoryColumns({ children, gap = "sm" }: { children: ReactNode; gap?: keyof typeof cards }) {
  return <div className={`grid items-stretch md:grid-cols-2 ${gap === "sm" ? "gap-4" : "gap-5"}`}>{children}</div>;
}

export function MemoryCard({ title, description, size = "sm", children }: { title: string; description: string; size?: keyof typeof cards; children: ReactNode }) {
  const look = cards[size];
  return (
    <section className={`min-w-0 rounded-row shadow-[var(--shadow-hairline)] ${look.box}`}>
      <div>
        <h2 className={look.title}>{title}</h2>
        <p className={`text-secondary ${look.description}`}>{description}</p>
      </div>
      {children}
    </section>
  );
}

/** One saved thing. Click the words to fix them: Enter or clicking away saves, Escape puts them back. */
export function MemoryEntry({ text, evidence, look = "line", maxLength, onSave, onRemove }: {
  text: string; evidence: string; look?: keyof typeof entries; maxLength: number; onSave: (text: string) => void; onRemove: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const cancelled = useRef(false);
  const style = entries[look];
  const finish = (next: string) => {
    setEditing(false);
    if (!cancelled.current && next.trim() && next.trim() !== text) onSave(next.trim());
  };
  return (
    <div className={`group relative ${style.box}`}>
      {editing ? (
        <textarea autoFocus aria-label="Edit" defaultValue={text} maxLength={maxLength} rows={1}
          onFocus={(event) => { cancelled.current = false; event.target.select(); }}
          onBlur={(event) => finish(event.target.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Escape") cancelled.current = true;
            if (event.key !== "Escape" && (event.key !== "Enter" || event.shiftKey)) return;
            event.preventDefault();
            event.currentTarget.blur();
          }}
          className={`focus-ring block field-sizing-content w-full resize-none rounded-xs bg-transparent text-primary ${style.text}`} />
      ) : (
        <button type="button" onClick={() => setEditing(true)}
          className={`focus-ring block w-full cursor-text rounded-xs text-left break-words whitespace-pre-wrap text-primary ${style.text}`}>{text}</button>
      )}
      <p className={`type-caption text-secondary ${style.evidence}`}>{evidence}</p>
      <button type="button" aria-label={`Remove: ${text}`} onClick={onRemove}
        className="focus-ring absolute top-2 right-0 flex size-7 items-center justify-center rounded-full bg-canvas text-secondary opacity-0 shadow-[var(--shadow-hairline)] transition-opacity duration-(--duration-quick) ease-(--ease-smooth-out) group-hover:opacity-100 hover:text-primary focus-visible:opacity-100">
        <Icon name="close" size="sm" />
      </button>
    </div>
  );
}

/** Full-width dashed button at the end of a card, for adding one more. */
export function AddPill({ children, loading, ...rest }: Pick<ComponentProps<"button">, "onClick" | "children"> & { loading?: boolean }) {
  return (
    <button type="button" {...rest} disabled={loading} aria-busy={loading || undefined}
      className="focus-ring inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-dashed border-dashed-button type-label text-neutral transition-colors duration-(--duration-quick) ease-(--ease-smooth-out) hover:bg-surface">
      {loading && <Spinner size="md" tone="current" decorative />}
      {children}
    </button>
  );
}

/** The current choice of a small set, such as the language. */
export function ChoicePill({ label, choice }: { label: string; choice: string }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="type-small text-secondary">{label}</span>
      <span className="inline-flex h-9 w-fit items-center rounded-full bg-primary px-3.5 type-label text-canvas">{choice}</span>
    </div>
  );
}
