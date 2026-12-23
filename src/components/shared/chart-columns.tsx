"use client";
import { useState, type KeyboardEvent, type ReactNode } from "react";
import { Link } from "@/components/ui";
import { money as dollars } from "@/lib/revenue";
import { axisMoney, columnTicks } from "./chart-scale";
import { useChartWidth } from "./use-chart-width";

const top = 10;
const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity };
/** `top` is the part of the value drawn above the rest, in the lighter color. */
export type Column = { label: string; value: number; top?: number };

/** Rounded at its top end only. */
function Block({ x, from, to, width, fill, round = 4 }: { x: number; from: number; to: number; width: number; fill: string; round?: number }) {
  if (from - to < 0.5) return null;
  const r = Math.min(round, from - to);
  return <path d={`M${x} ${from}V${to + r}Q${x} ${to} ${x + r} ${to}H${x + width - r}Q${x + width} ${to} ${x + width} ${to + r}V${from}Z`} className={fill} />;
}

function Bars({ column, x, width, y }: { column: Column; x: number; width: number; y: (value: number) => number }) {
  const value = Math.max(0, column.value);
  const upper = Math.min(value, Math.max(0, column.top ?? 0));
  const split = y(value - upper);
  if (!upper) return <Block x={x} from={y(0)} to={y(value)} width={width} fill="fill-chart-1" />;
  return (
    <>
      <Block x={x} from={y(0)} to={split} width={width} fill="fill-chart-1" round={1} />
      <Block x={x} from={upper < value ? split - 2 : split} to={y(value)} width={width} fill="fill-chart-2" />
    </>
  );
}

const looks = { count: { left: 30, bar: 24, say: String, axis: String }, money: { left: 44, bar: 32, say: dollars, axis: axisMoney } };

/** Amounts per period. The newest column shows its number; point at another, or use the arrow keys, to read it. */
export function ColumnChart({ columns, unit, height = 300, money = false, topName }: { columns: Column[]; unit: string; height?: number; money?: boolean; /** What the lighter part is, for reading aloud. */ topName?: string }) {
  const [frame, width] = useChartWidth(548);
  const [active, setActive] = useState<number | null>(null);
  const { left, bar: widest, say, axis } = looks[money ? "money" : "count"];
  const bottom = height - 22;
  const last = columns.length - 1;
  const ticks = columnTicks(Math.max(0, ...columns.map((c) => c.value)));
  const slot = (width - left) / Math.max(columns.length, 1);
  const bar = Math.min(widest, slot * 0.7);
  const y = (value: number) => bottom - (value / ticks[ticks.length - 1]) * (bottom - top);
  const middle = (i: number) => left + slot * (i + 0.5);
  const dates = new Set(columns.length <= 6 ? columns.keys() : [0, Math.round(last * 0.36), Math.round(last * 0.73), last]);
  const shown = active ?? last;
  const read = (c?: Column) => (c ? `${c.label}: ${say(c.value)}${c.top !== undefined && topName ? `, ${say(c.top)} ${topName}` : ""}` : "");
  const press = (e: KeyboardEvent) => {
    if (!(e.key in moves)) return;
    e.preventDefault();
    setActive(Math.min(last, Math.max(0, shown + moves[e.key])));
  };
  return (
    <div ref={frame} className="w-full min-w-0">
      <svg viewBox={`0 0 ${width} ${height}`} height={height} role="img" tabIndex={0} className="focus-ring block w-full rounded-xs type-micro"
        aria-label={`${unit}. Latest, ${read(columns[last])}. Use the arrow keys to read each one.`} onKeyDown={press} onBlur={() => setActive(null)} onPointerLeave={() => setActive(null)}>
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={left} x2={width} y1={y(tick)} y2={y(tick)} className="stroke-chart-grid" />
            <text x={left - 8} y={y(tick) + 4} textAnchor="end" className="fill-secondary">{axis(tick)}</text>
          </g>
        ))}
        {columns.map((c, i) => (
          <g key={c.label} onPointerEnter={() => setActive(i)}>
            <rect x={middle(i) - slot / 2} y={top} width={slot} height={bottom - top} fill="transparent" />
            <Bars column={c} x={middle(i) - bar / 2} width={bar} y={y} />
            {i === shown && <text x={middle(i)} y={y(Math.max(0, c.value)) - 6} textAnchor="middle" className="fill-primary font-medium">{say(c.value)}</text>}
            {(active === null ? dates.has(i) : i === active) && <text x={middle(i)} y={height - 5} textAnchor="middle" className="fill-secondary">{c.label}</text>}
          </g>
        ))}
      </svg>
      <span className="sr-only" aria-live="polite">{active === null ? "" : read(columns[active])}</span>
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
