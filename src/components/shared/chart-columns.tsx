"use client";
import { useState, type KeyboardEvent, type ReactNode } from "react";
import { Link } from "@/components/ui";
import { columnTicks } from "./chart-scale";
import { useChartWidth } from "./use-chart-width";

const left = 30;
const top = 10;
const barWidth = 24;
const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity };

/** Amounts per period. The newest column shows its number; point at another, or use the arrow keys, to read it. */
export function ColumnChart({ columns, unit, height = 300 }: { columns: { label: string; value: number }[]; unit: string; height?: number }) {
  const [frame, width] = useChartWidth(548);
  const [active, setActive] = useState<number | null>(null);
  const bottom = height - 22;
  const last = columns.length - 1;
  const ticks = columnTicks(Math.max(0, ...columns.map((c) => c.value)));
  const slot = (width - left) / Math.max(columns.length, 1);
  const bar = Math.min(barWidth, slot * 0.7);
  const y = (value: number) => bottom - (value / ticks[ticks.length - 1]) * (bottom - top);
  const middle = (i: number) => left + slot * (i + 0.5);
  const dates = new Set([0, Math.round(last * 0.36), Math.round(last * 0.73), last]);
  const shown = active ?? last;
  const press = (e: KeyboardEvent) => {
    if (!(e.key in moves)) return;
    e.preventDefault();
    setActive(Math.min(last, Math.max(0, shown + moves[e.key])));
  };
  return (
    <div ref={frame} className="w-full min-w-0">
      <svg viewBox={`0 0 ${width} ${height}`} height={height} role="img" tabIndex={0} className="focus-ring block w-full rounded-xs type-micro"
        aria-label={`${unit}. ${columns[last]?.value ?? 0} in the latest. Use the arrow keys to read each one.`} onKeyDown={press} onBlur={() => setActive(null)} onPointerLeave={() => setActive(null)}>
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={left} x2={width} y1={y(tick)} y2={y(tick)} className="stroke-chart-grid" />
            <text x={left - 8} y={y(tick) + 4} textAnchor="end" className="fill-secondary">{tick}</text>
          </g>
        ))}
        {columns.map((c, i) => {
          const x = middle(i) - bar / 2;
          const r = Math.min(4, bottom - y(c.value));
          return (
            <g key={c.label} onPointerEnter={() => setActive(i)}>
              <rect x={middle(i) - slot / 2} y={top} width={slot} height={bottom - top} fill="transparent" />
              {c.value > 0 && <path d={`M${x} ${bottom}V${y(c.value) + r}Q${x} ${y(c.value)} ${x + r} ${y(c.value)}H${x + bar - r}Q${x + bar} ${y(c.value)} ${x + bar} ${y(c.value) + r}V${bottom}Z`} className="fill-chart-1" />}
              {i === shown && <text x={middle(i)} y={y(c.value) - 6} textAnchor="middle" className="fill-primary font-medium">{c.value}</text>}
              {(active === null ? dates.has(i) : i === active) && <text x={middle(i)} y={height - 5} textAnchor="middle" className="fill-secondary">{c.label}</text>}
            </g>
          );
        })}
      </svg>
      <span className="sr-only" aria-live="polite">{active === null ? "" : `${columns[active].label}: ${columns[active].value}`}</span>
    </div>
  );
}

/** Things that happened, newest first, joined by a line. */
export function Timeline({ children }: { children: ReactNode }) {
  return (
    <ol className="relative flex flex-col gap-5.5">
      <li aria-hidden className="absolute top-2 bottom-3.5 left-[5px] w-0.5 bg-chart-grid" />
      {children}
    </ol>
  );
}

export function TimelineItem({ title, meta, href }: { title: string; meta: string; href?: string }) {
  return (
    <li className="relative flex gap-3">
      <span aria-hidden className="mt-[3px] size-3 shrink-0 rounded-full bg-chart-1 ring-3 ring-canvas" />
      <div className="min-w-0">
        <div className="line-clamp-2 type-small text-primary">{href ? <Link href={href} external unstyled className="focus-ring rounded-xs hover:underline">{title}</Link> : title}</div>
        <div className="type-caption text-secondary">{meta}</div>
      </div>
    </li>
  );
}
