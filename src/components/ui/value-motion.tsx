"use client";
import { useLayoutEffect, useRef } from "react";
import { prefersReducedMotion, readDurationMs, useTimerRef } from "./motion";

function parseNumeric(s: string): number | null {
  const cleaned = s.replace(/[^0-9.-]/g, "");
  if (!cleaned || cleaned === "-" || cleaned === "." || cleaned === "-.") return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function buildDigitSlots(animEl: HTMLSpanElement, prev: string, next: string) {
  const prevChars = [...prev];
  const nextChars = [...next];
  const sameLength = prevChars.length === nextChars.length;
  let prefixDone = false;

  nextChars.forEach((ch, i) => {
    const isStablePrefix = sameLength ? prevChars[i] === ch : !prefixDone && prevChars[i] === ch && !/\d/.test(ch);
    if (isStablePrefix) {
      animEl.append(ch);
      return;
    }
    prefixDone = true;

    const slot = document.createElement("span");
    slot.className = "t-subtle-slot";
    if (sameLength) {
      const old = document.createElement("span");
      old.className = "t-subtle-old";
      old.setAttribute("aria-hidden", "true");
      old.textContent = prevChars[i];
      slot.appendChild(old);
    }
    const fresh = document.createElement("span");
    fresh.className = "t-subtle-new";
    fresh.textContent = ch;
    slot.appendChild(fresh);
    animEl.appendChild(slot);
  });
}

/** Cross-fades changed digits in place when a numeric string updates (36-number-subtle-change). */
export function SubtleNumber({ value }: { value: string }) {
  const staticRef = useRef<HTMLSpanElement>(null);
  const animRef = useRef<HTMLSpanElement>(null);
  const prevValueRef = useRef(value);
  const timer = useTimerRef();

  useLayoutEffect(() => {
    const prev = prevValueRef.current;
    if (prev === value) return;
    prevValueRef.current = value;

    const staticEl = staticRef.current;
    const animEl = animRef.current;
    if (!staticEl || !animEl || prefersReducedMotion()) return;

    timer.clear();
    const prevNum = parseNumeric(prev);
    const nextNum = parseNumeric(value);
    const dir = prevNum !== null && nextNum !== null && nextNum < prevNum ? "-1" : "1";

    animEl.style.setProperty("--subtle-dir", dir);
    animEl.classList.remove("is-animating");
    animEl.replaceChildren();
    buildDigitSlots(animEl, prev, value);

    staticEl.hidden = true;
    animEl.hidden = false;
    void animEl.offsetHeight;
    animEl.classList.add("is-animating");

    timer.schedule(() => {
      animEl.classList.remove("is-animating");
      animEl.replaceChildren();
      animEl.hidden = true;
      staticEl.hidden = false;
    }, readDurationMs("--subtle-dur", 455) + 40);
  }, [value, timer]);

  return (
    <>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true" ref={staticRef}>{value}</span>
      <span aria-hidden="true" ref={animRef} className="t-subtle-number" hidden />
    </>
  );
}

/** Cross-blurs a label in place while easing width between old and new text (34-text-swap-soft). */
export function SoftText({ text }: { text: string }) {
  const staticRef = useRef<HTMLSpanElement>(null);
  const animRef = useRef<HTMLSpanElement>(null);
  const prevTextRef = useRef(text);
  const timer = useTimerRef();

  useLayoutEffect(() => {
    const prev = prevTextRef.current;
    if (prev === text) return;
    prevTextRef.current = text;

    const staticEl = staticRef.current;
    const animEl = animRef.current;
    if (!staticEl || !animEl || prefersReducedMotion()) return;

    const wasAnimating = !animEl.hidden;
    const w0 = (wasAnimating ? animEl : staticEl).getBoundingClientRect().width;
    timer.clear();

    const out = document.createElement("span");
    out.className = "t-text-soft-old";
    out.setAttribute("aria-hidden", "true");
    out.textContent = prev;

    const inn = document.createElement("span");
    inn.className = "t-text-soft-new";
    inn.textContent = text;

    staticEl.hidden = true;
    animEl.hidden = false;
    animEl.classList.remove("is-swapping");
    animEl.style.removeProperty("width");
    animEl.replaceChildren(out, inn);

    const w1 = inn.getBoundingClientRect().width;
    animEl.style.width = `${w0}px`;
    void animEl.offsetWidth;
    animEl.classList.add("is-swapping");
    animEl.style.width = `${w1}px`;

    const dur = Math.max(
      readDurationMs("--text-soft-dur", 200),
      readDurationMs("--text-soft-resize-dur", 240),
    );
    timer.schedule(() => {
      animEl.classList.remove("is-swapping");
      animEl.style.removeProperty("width");
      animEl.replaceChildren();
      animEl.hidden = true;
      staticEl.hidden = false;
    }, dur + 40);
  }, [text, timer]);

  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" ref={staticRef}>{text}</span>
      <span aria-hidden="true" ref={animRef} className="t-text-soft" hidden />
    </>
  );
}
