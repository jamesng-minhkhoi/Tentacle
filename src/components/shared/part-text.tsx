"use client";
import { useRef, useState, type FocusEvent, type SyntheticEvent } from "react";
import { Button } from "@/components/ui";
import { blankAt } from "@/lib/blanks";
import { splitPoint } from "@/lib/post-tips";
import { BlankText } from "./blanks";

const words = "col-start-1 row-start-1 type-lead !leading-[1.45] break-words whitespace-pre-wrap";

/** A text box that looks like the post. The words are drawn underneath, so blanks can be marked while you type. */
function Words({ label, value, readOnly, autoFocus, placeholder, onChange, onBlank }: {
  label: string; value: string; readOnly?: boolean; autoFocus?: boolean; placeholder?: string; onChange: (value: string) => void; onBlank: (blank: string) => void;
}) {
  const find = (event: SyntheticEvent<HTMLTextAreaElement>) => {
    const { selectionStart, selectionEnd } = event.currentTarget;
    const blank = selectionStart === selectionEnd ? blankAt(value, selectionStart) : null;
    if (blank) onBlank(blank);
  };
  return (
    <div className="grid">
      <div aria-hidden className={`${words} text-primary`}><BlankText text={value} />{"\u200b"}</div>
      <textarea aria-label={label} value={value} readOnly={readOnly} autoFocus={autoFocus} placeholder={placeholder} rows={1} onChange={(event) => onChange(event.target.value)} onClick={readOnly ? undefined : find}
        className={`${words} field-sizing-content w-full resize-none bg-transparent text-transparent caret-focus outline-none placeholder:text-secondary`} />
    </div>
  );
}

/** One part's words. With `offerSplit` it shows where the part would split best, but never moves while someone types. */
export function PartText({ label, value, locked, autoFocus, placeholder, offerSplit, onChange, onSplit, onFocus, onBlank }: {
  label: string; value: string; locked?: boolean; autoFocus?: boolean; placeholder?: string; offerSplit?: boolean;
  onChange: (value: string) => void; onSplit: (at: number) => void; onFocus: () => void; onBlank: (blank: string) => void;
}) {
  /** Where it is cut while someone types. -1: not cut. Null: nobody is typing. */
  const [held, setHeld] = useState<number | null>(null);
  const best = offerSplit && !locked ? splitPoint(value) ?? -1 : -1;
  const at = held ?? best;
  const focus = () => { setHeld((h) => h ?? best); onFocus(); };
  const box = useRef<HTMLDivElement>(null);
  // Showing the split moves everything around it, so it waits until the click or Tab that left the box has landed.
  const settle = () => setTimeout(() => { if (!box.current?.contains(document.activeElement)) setHeld(null); });
  const blur = (event: FocusEvent<HTMLDivElement>) => {
    if (event.currentTarget.contains(event.relatedTarget)) return;
    if (document.querySelector(":active")) addEventListener("pointerup", settle, { once: true });
    else settle();
  };
  const common = { readOnly: locked, onBlank };

  if (at <= 0 || at >= value.length) return <div ref={box} onFocus={focus} onBlur={blur}><Words {...common} label={label} value={value} autoFocus={autoFocus} placeholder={placeholder} onChange={onChange} /></div>;
  const head = value.slice(0, at).trimEnd();
  const gap = value.slice(head.length, at);
  return (
    <div ref={box} onFocus={focus} onBlur={blur}>
      <Words {...common} label={`${label}, up to the split`} value={head} onChange={(next) => { setHeld(next.length + gap.length); onChange(next + gap + value.slice(at)); }} />
      <div className="my-1.5 flex items-center gap-2.5">
        <span aria-hidden className="flex-1 border-t-[1.5px] border-dashed border-dashed-strong" />
        <Button icon="split" onClick={() => { setHeld(null); onSplit(at); }}>Split here</Button>
        <span aria-hidden className="flex-1 border-t-[1.5px] border-dashed border-dashed-strong" />
      </div>
      <Words {...common} label={`${label}, after the split`} value={value.slice(at)} onChange={(next) => onChange(value.slice(0, at) + next)} />
    </div>
  );
}
