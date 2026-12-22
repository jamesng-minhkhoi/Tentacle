"use client";
import { Tabs as T } from "radix-ui";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { prefersReducedMotion } from "./motion";

export type TabItem = { value: string; label: string; content: ReactNode; disabled?: boolean };

export function Tabs({ items, defaultValue, value, onValueChange, label }: {
  items: TabItem[];
  label: string;
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
}) {
  const fallbackValue = defaultValue ?? items.find((t) => !t.disabled)?.value ?? items[0]?.value;
  const [uncontrolledValue, setUncontrolledValue] = useState(fallbackValue);
  const activeValue = value !== undefined ? value : uncontrolledValue;
  const activeIndex = items.findIndex((t) => t.value === activeValue);

  const listRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const hasMeasuredRef = useRef(false);
  const lastAnimatedValueRef = useRef<string | undefined>(undefined);
  const prevPanelRef = useRef<{ value?: string; index: number }>({ value: activeValue, index: activeIndex });

  const placePill = useCallback((animate: boolean) => {
    const list = listRef.current;
    const pill = pillRef.current;
    if (!list || !pill) return;
    const activeTrigger = list.querySelector<HTMLElement>('[data-state="active"]');
    if (!activeTrigger || activeTrigger.offsetWidth === 0) return;

    const x = activeTrigger.offsetLeft;
    const w = activeTrigger.offsetWidth;
    if (!animate) {
      const prev = pill.style.transition;
      pill.style.transition = "none";
      pill.style.transform = `translateX(${x}px)`;
      pill.style.width = `${w}px`;
      pill.style.opacity = "1";
      void pill.offsetWidth;
      pill.style.transition = prev;
    } else {
      pill.style.transform = `translateX(${x}px)`;
      pill.style.width = `${w}px`;
      pill.style.opacity = "1";
    }
    hasMeasuredRef.current = true;
  }, []);

  useLayoutEffect(() => {
    const shouldAnimate = hasMeasuredRef.current && lastAnimatedValueRef.current !== activeValue;
    lastAnimatedValueRef.current = activeValue;
    placePill(shouldAnimate);
  }, [activeValue, items, placePill]);

  useLayoutEffect(() => {
    const prev = prevPanelRef.current;
    if (prev.value === activeValue) return;
    const dir = activeIndex >= prev.index ? 1 : -1;
    prevPanelRef.current = { value: activeValue, index: activeIndex };

    const panel = panelRef.current;
    if (!panel || prefersReducedMotion()) return;
    panel.style.setProperty("--tab-dir", String(dir));
    panel.classList.remove("t-tab-panel");
    void panel.offsetWidth;
    panel.classList.add("t-tab-panel");
  }, [activeValue, activeIndex]);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const onResize = () => placePill(false);
    window.addEventListener("resize", onResize);
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onResize) : null;
    observer?.observe(list);
    for (const child of list.querySelectorAll('[role="tab"]')) {
      observer?.observe(child);
    }
    return () => {
      window.removeEventListener("resize", onResize);
      observer?.disconnect();
    };
  }, [items, placePill]);

  return (
    <T.Root
      defaultValue={fallbackValue}
      value={value}
      onValueChange={(next) => {
        setUncontrolledValue(next);
        onValueChange?.(next);
      }}
      className="flex min-w-0 flex-col gap-6"
    >
      <T.List ref={listRef} aria-label={label} className="t-tabs relative flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-surface p-1">
        <span ref={pillRef} aria-hidden className="t-tabs-pill pointer-events-none absolute top-1 left-0 z-0 h-11 rounded-full bg-canvas opacity-0 shadow-[var(--shadow-hairline)]" />
        {items.map((t) => (
          <T.Trigger
            key={t.value}
            value={t.value}
            disabled={t.disabled}
            className="t-tab focus-ring relative z-10 h-11 shrink-0 rounded-full px-5 type-label text-secondary hover:text-primary data-[state=active]:text-primary disabled:pointer-events-none disabled:opacity-40"
          >
            {t.label}
          </T.Trigger>
        ))}
      </T.List>
      {items.map((t) => (
        <T.Content key={t.value} value={t.value} className="focus-ring rounded-md">
          <div
            ref={t.value === activeValue ? panelRef : undefined}
            onAnimationEnd={(e) => {
              if (e.target === e.currentTarget) e.currentTarget.classList.remove("t-tab-panel");
            }}
          >
            {t.content}
          </div>
        </T.Content>
      ))}
    </T.Root>
  );
}
