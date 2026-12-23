"use client";
import { Fragment, useId, useState, type ReactNode } from "react";

export type TrailStep = { label: string; state: "done" | "current" | "todo"; /** Set when this step can be opened. */ onOpen?: () => void };

/** The steps of a remix. Steps with something in them can be clicked to go back. */
export function StepTrail({ steps }: { steps: TrailStep[] }) {
  return (
    <ol className="flex flex-wrap items-center gap-3">
      {steps.map((step, i) => (
        <Fragment key={step.label}>
          {i > 0 && <li aria-hidden className="h-px w-9 bg-(--border-step)" />}
          <li>
            <button type="button" disabled={!step.onOpen} onClick={step.onOpen} aria-current={step.state === "current" ? "step" : undefined}
              className={`focus-ring flex items-center gap-2 rounded-full type-small transition-colors duration-(--duration-quick) ease-(--ease-smooth-out) enabled:hover:text-primary ${step.state === "current" ? "text-primary" : "text-secondary"}`}>
              <span className={`flex size-6 items-center justify-center rounded-full type-caption ${step.state === "todo" ? "bg-(--bg-step) text-secondary" : "bg-primary text-canvas"}`}>{step.state === "done" ? "✓" : i + 1}</span>
              {step.label}
            </button>
          </li>
        </Fragment>
      ))}
    </ol>
  );
}

/** The round on the left, what is being learned on the right. Stacks in a half-screen window. */
export function RemixLayout({ question, children, aside }: { question: string; children: ReactNode; aside: ReactNode }) {
  return (
    <div className="flex flex-col gap-5 min-[1240px]:flex-row">
      <div className="flex min-w-0 flex-col gap-4 min-[1240px]:w-[686px] min-[1240px]:shrink-0">
        <h2 aria-live="polite" className="text-[20px] leading-[normal] tracking-[-0.01em] text-primary">{question}</h2>
        {children}
      </div>
      {aside}
    </div>
  );
}

/** Cards line up: every card is as tall as the tallest one, and the names below start on one line. */
export function VariantRow({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-[repeat(auto-fill,218px)] gap-4">{children}</div>;
}

export function VariantCard({ name, why, picked, disabled, onPick, children }: { name: string; why: string; picked: boolean; disabled?: boolean; onPick: () => void; children: ReactNode }) {
  const id = useId();
  return (
    <button type="button" aria-label={`Pick ${name}`} aria-describedby={id} aria-pressed={picked} disabled={disabled} onClick={onPick}
      className="focus-ring row-span-2 grid w-[218px] grid-rows-subgrid gap-y-2.5 rounded-card text-left text-primary">
      <span id={id} className={`block rounded-card transition-shadow duration-(--duration-quick) ease-(--ease-smooth-out) ${picked ? "shadow-[0_0_0_3px_var(--accent)]" : ""}`}>{children}</span>
      <span className="block">
        <span className="block type-body">{name}</span>
        <span className="mt-0.5 block type-small !leading-[1.35] text-secondary">{why}</span>
      </span>
    </button>
  );
}

/** Holds the place of the three options while they are being written. */
export function VariantsLoading({ label, pictures }: { label: string; /** Pictures are taller than words. */ pictures?: boolean }) {
  return (
    <div role="status" aria-label={label} className="flex flex-wrap gap-4">
      {[0, 1, 2].map((i) => (
        <div key={i} aria-hidden className="flex w-[218px] flex-col gap-2.5">
          <div className={`t-skel-pulse rounded-card bg-muted ${pictures ? "h-97" : "h-84"}`} />
          <div className="flex h-[34px] flex-col justify-between">
            <div className="t-skel-pulse h-3.5 w-24 rounded-full bg-muted" />
            <div className="t-skel-pulse h-3 w-40 rounded-full bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** "None of these?" Say it in your own words, press Enter, get three new ones. */
export function SteerField({ placeholder, maxLength, disabled, onSend }: { placeholder: string; maxLength: number; disabled?: boolean; onSend: (words: string) => void }) {
  const [words, setWords] = useState("");
  const ready = words.trim().length > 0 && !disabled;
  return (
    <form className="relative" onSubmit={(event) => { event.preventDefault(); if (ready) onSend(words.trim()); }}>
      <input aria-label="Say what you’re going for" value={words} maxLength={maxLength} disabled={disabled} placeholder={placeholder} onChange={(event) => setWords(event.target.value)}
        className={`focus-ring h-10.5 w-full rounded-full bg-canvas pl-4.5 type-small text-primary shadow-[var(--shadow-hairline)] placeholder:text-label-muted disabled:opacity-60 ${ready ? "pr-28" : "pr-4.5"}`} />
      {ready && <button type="submit" className="focus-ring absolute inset-y-1 right-1 rounded-full bg-surface px-3.5 type-label text-primary transition-colors duration-(--duration-quick) ease-(--ease-smooth-out) hover:bg-muted">Show 3 more</button>}
    </form>
  );
}
