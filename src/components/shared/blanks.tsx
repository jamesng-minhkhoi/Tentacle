"use client";
import { useState } from "react";
import { Button } from "@/components/ui";
import { fillBlanks, maxAnswer, pieces } from "@/lib/blanks";

/** Blue and dashed: a gap only the owner can fill. Drawn without padding, so it takes exactly the room its words take. */
const blankLook = "rounded-xs bg-info-bg box-decoration-clone text-info shadow-[-2px_0_var(--status-info-bg),2px_0_var(--status-info-bg)] border-b-[1.5px] border-dashed border-info";

/** Words with their open blanks marked. */
export function BlankText({ text, answers = {} }: { text: string; answers?: Record<string, string> }) {
  return pieces(fillBlanks(text, answers)).map((p, i) => (p.blank ? <span key={i} className={blankLook}>{p.text}</span> : p.text));
}

/** Asks for one blank in one short question. */
export function BlankQuestion({ question, count, busy, quiet = "Skip for now", onQuiet, onFill, inset }: {
  question: string; /** "Blank 1 of 4" */ count: string; busy?: boolean; quiet?: string; onQuiet: () => void; onFill: (answer: string) => void; /** Smaller, for inside a post. */ inset?: boolean;
}) {
  const [answer, setAnswer] = useState("");
  const ready = answer.trim().length > 0;
  return (
    <form onSubmit={(event) => { event.preventDefault(); if (ready && !busy) onFill(answer); }} className={`flex flex-col gap-3 bg-surface ${inset ? "rounded-tile px-4 pt-3.5 pb-3" : "rounded-lg px-6 pt-4.5 pb-5"}`}>
      <label className={`flex flex-col gap-2.5 ${inset ? "type-body" : "type-lead"}`}>
        {question}
        <input autoFocus value={answer} maxLength={maxAnswer} onChange={(event) => setAnswer(event.target.value)} className="focus-ring h-11 w-full rounded-full bg-canvas px-4.5 type-body text-primary" />
      </label>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="type-small text-secondary">{count}</span>
        <span className="flex gap-2"><Button variant="quiet" onClick={onQuiet}>{quiet}</Button><Button type="submit" variant={inset ? "secondary" : "primary"} loading={busy} disabled={!ready}>Fill it in</Button></span>
      </div>
    </form>
  );
}
