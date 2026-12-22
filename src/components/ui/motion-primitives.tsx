"use client";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "./cn";
import { prefersReducedMotion, readDurationMs, useTimerRef } from "./motion";

/** Cross-fades two icons (or reveals an active icon) in the same grid slot (09-icon-swap). */
export function IconSwap({
  active,
  idle,
  activeNode,
}: {
  active: boolean;
  idle?: ReactNode;
  activeNode: ReactNode;
}) {
  if (idle === undefined) {
    if (!active) return null;
    return (
      <span className="t-icon-swap" data-state="b">
        <span className="t-icon t-icon-enter" data-icon="b">{activeNode}</span>
      </span>
    );
  }
  return (
    <span className="t-icon-swap" data-state={active ? "b" : "a"}>
      <span className="t-icon" data-icon="a">{idle}</span>
      <span className="t-icon" data-icon="b">{activeNode}</span>
    </span>
  );
}

/** Cross-fades and un-blurs from a skeleton placeholder to loaded content (14-skeleton-reveal). */
export function SkeletonReveal({
  loading = false,
  skeleton,
  children,
  inline,
}: {
  loading?: boolean;
  skeleton: ReactNode;
  children: ReactNode;
  inline?: boolean;
}) {
  const [initialLoading] = useState(loading);
  const wrapRef = useRef<HTMLDivElement>(null);
  const skelRef = useRef<HTMLDivElement>(null);
  const prevLoadingRef = useRef(loading);
  const timer = useTimerRef();

  useLayoutEffect(() => {
    const prev = prevLoadingRef.current;
    prevLoadingRef.current = loading;
    const wrap = wrapRef.current;
    const skel = skelRef.current;
    if (!wrap || !skel || prev === loading) return;

    timer.clear();
    if (loading) {
      skel.hidden = false;
      wrap.classList.add("is-resetting");
      wrap.classList.remove("is-revealed");
      void wrap.offsetWidth;
      wrap.classList.remove("is-resetting");
      return;
    }

    if (prefersReducedMotion()) {
      wrap.classList.add("is-revealed");
      skel.hidden = true;
      return;
    }

    void wrap.offsetWidth;
    wrap.classList.add("is-revealed");
    timer.schedule(() => {
      skel.hidden = true;
    }, readDurationMs("--reveal-dur", 400) + 40);
  }, [loading, timer]);

  return (
    <div
      ref={wrapRef}
      data-inline={inline ? "true" : undefined}
      className={cn("t-skel", !initialLoading && "is-revealed")}
    >
      <div ref={skelRef} aria-hidden="true" hidden={!initialLoading} className="t-skel-skeleton">
        {skeleton}
      </div>
      <div aria-hidden={loading || undefined} inert={loading || undefined} className="t-skel-content">
        {children}
      </div>
    </div>
  );
}

/** Smoothly expands/collapses an appearing or disappearing notice without snapping layout. */
export function Notice({ open = true, children }: { open?: boolean; children: ReactNode }) {
  return (
    <div className="t-notice" data-open={open ? "true" : "false"} aria-hidden={!open || undefined}>
      <div className="t-notice-inner" inert={!open || undefined}>
        {children}
      </div>
    </div>
  );
}

/** Swaps text states in place with a vertical blur-fade (04-text-states-swap). */
export function TextSwap({
  text,
  tone = "secondary",
  role,
  id,
}: {
  text?: string;
  tone?: "secondary" | "danger";
  role?: "alert";
  id?: string;
}) {
  const [initialText] = useState(text);
  const [initialTone] = useState(tone);
  const visRef = useRef<HTMLSpanElement>(null);
  const prevTextRef = useRef(text);
  const timer = useTimerRef();

  useLayoutEffect(() => {
    const prev = prevTextRef.current;
    prevTextRef.current = text;
    const el = visRef.current;
    if (!el || text === undefined || prev === text) return;

    const toneClass = tone === "danger" ? "text-danger" : "text-secondary";
    if (prev === undefined || prefersReducedMotion()) {
      timer.clear();
      el.className = cn("t-text-swap", toneClass);
      el.textContent = text;
      return;
    }

    el.classList.remove("is-enter-start");
    el.classList.add("is-exit");
    timer.schedule(() => {
      el.textContent = text;
      el.className = cn("t-text-swap is-enter-start", toneClass);
      void el.offsetHeight;
      el.classList.remove("is-enter-start");
    }, readDurationMs("--text-swap-dur", 150));
  }, [text, tone, timer]);

  const initialClass = initialTone === "danger" ? "text-danger" : "text-secondary";

  return (
    <p id={id} role={role} className="type-small">
      <span className="sr-only">{text}</span>
      <span ref={visRef} aria-hidden="true" className={cn("t-text-swap", initialClass)}>
        {initialText}
      </span>
    </p>
  );
}
