"use client";
import { useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Icon, Link, Spinner } from "@/components/ui";

const cards = {
  sm: { box: "p-4.5", title: "text-[17px]", description: "mt-0.75 mb-1 type-caption" },
  md: { box: "flex flex-col gap-4 p-5.5", title: "type-subheading !leading-[normal]", description: "mt-1 type-small" },
};
const entries = {
  line: { box: "border-b border-border py-2.75 last:border-b-0", text: "type-compact", evidence: "mt-0.75" },
  tile: { box: "rounded-tile bg-surface px-4 py-3.5", text: "type-body !leading-[1.4]", evidence: "mt-1.5" },
};
const gridCols = { 2: "md:grid-cols-2", 3: "md:grid-cols-2 lg:grid-cols-3" };

export function MemoryColumns({ children, gap = "sm", cols = 2, align = "stretch" }: {
  children: ReactNode; gap?: keyof typeof cards; cols?: keyof typeof gridCols; align?: "stretch" | "start";
}) {
  return <div className={`grid ${align === "start" ? "items-start" : "items-stretch"} ${gridCols[cols]} ${gap === "sm" ? "gap-4" : "gap-5"}`}>{children}</div>;
}

export function MemoryCard({ title, description, action, size = "sm", children }: {
  title: string; description: string; action?: ReactNode; size?: keyof typeof cards; children: ReactNode;
}) {
  const look = cards[size];
  return (
    <section className={`min-w-0 rounded-row shadow-[var(--shadow-hairline)] ${look.box}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className={look.title}>{title}</h2>
          <p className={`text-secondary ${look.description}`}>{description}</p>
        </div>
        {action && <div className="shrink-0 pt-0.5">{action}</div>}
      </div>
      <div>{children}</div>
    </section>
  );
}

/** One saved thing. Click the words to fix them: Enter or clicking away saves, Escape puts them back. */
export function MemoryEntry({ text, evidence, look = "line", maxLength = 300, readOnly, onSave, onRemove }: {
  text: string; evidence: string; look?: keyof typeof entries; maxLength?: number; readOnly?: boolean;
  onSave?: (text: string) => void; onRemove?: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const cancelled = useRef(false);
  const style = entries[look];
  const finish = (next: string) => {
    setEditing(false);
    if (!cancelled.current && next.trim() && next.trim() !== text) onSave?.(next.trim());
  };
  if (readOnly) {
    return (
      <div className={style.box}>
        <p className={`block w-full break-words whitespace-pre-wrap text-primary ${style.text}`}>{text}</p>
        <p className={`type-caption text-secondary ${style.evidence}`}>{evidence}</p>
      </div>
    );
  }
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
      {onRemove && (
        <button type="button" aria-label={`Remove: ${text}`} onClick={onRemove}
          className="focus-ring absolute top-2 right-0 flex size-7 items-center justify-center rounded-full bg-canvas text-secondary opacity-0 shadow-[var(--shadow-hairline)] transition-opacity duration-(--duration-quick) ease-(--ease-smooth-out) group-hover:opacity-100 hover:text-primary focus-visible:opacity-100">
          <Icon name="close" size="sm" />
        </button>
      )}
    </div>
  );
}

/** A clickable row inside a MemoryCard (such as a release or quote that starts a post). */
export function MemoryLinkEntry({ href, text, evidence, onRemove }: {
  href: string; text: string; evidence: string; onRemove?: () => void;
}) {
  return (
    <div className="group relative border-b border-border py-2.75 last:border-b-0">
      <Link href={href} unstyled className="focus-ring block rounded-xs pr-8 text-left text-primary">
        <span className="block type-compact break-words whitespace-pre-wrap text-primary">{text}</span>
        <span className="mt-0.75 block type-caption text-secondary">{evidence}</span>
      </Link>
      {onRemove && (
        <button type="button" aria-label={`Remove: ${text}`} onClick={onRemove}
          className="focus-ring absolute top-2 right-0 flex size-7 items-center justify-center rounded-full bg-canvas text-secondary opacity-0 shadow-[var(--shadow-hairline)] transition-opacity duration-(--duration-quick) ease-(--ease-smooth-out) group-hover:opacity-100 hover:text-primary focus-visible:opacity-100">
          <Icon name="close" size="sm" />
        </button>
      )}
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
