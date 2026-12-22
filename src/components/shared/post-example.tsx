import type { ReactNode } from "react";

export function PostExamples({ title, empty, children }: { title: string; empty?: string; children?: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-2.5">
      <h2 className="type-body">{title}</h2>
      {empty ? <p className="max-w-[446px] type-caption text-secondary">{empty}</p> : <ul className="flex max-w-[446px] flex-wrap gap-2.5">{children}</ul>}
    </section>
  );
}

/** A post you picked or passed on, as a small picture. Passed ones are faded. Click to read, fix or remove it. */
export function PostExample({ text, passed, onOpen }: { text: string; passed?: boolean; onOpen: () => void }) {
  return (
    <li className={passed ? "opacity-60 grayscale" : undefined}>
      <button type="button" onClick={onOpen}
        className="focus-ring block h-[185px] w-26 overflow-hidden rounded-[13px] bg-canvas px-[9px] pt-[13px] pb-2 text-left text-[7.5px] leading-[1.25] font-medium break-words whitespace-pre-wrap text-ink shadow-[inset_0_0_0_1px_var(--border-default)]">
        <span className="line-clamp-[17]">{text}</span>
      </button>
    </li>
  );
}
