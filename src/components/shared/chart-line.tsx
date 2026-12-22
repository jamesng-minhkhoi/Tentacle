"use client";
import { money as dollars } from "@/lib/revenue";
import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { axisMoney, lineTicks, short } from "./chart-scale";
import { useChartWidth } from "./use-chart-width";

export type ChartPoint = { label: string; value: number };

const left = 38;
const right = 52;
const top = 10;

const inDollars = { axis: axisMoney, say: dollars, exact: dollars };
const asCount = { axis: short, say: short, exact: (n: number) => n.toLocaleString("en-US") };

function describe(points: ChartPoint[], unit: string, say: (n: number) => string) {
  const last = points[points.length - 1];
  const peak = points.reduce((a, b) => (b.value > a.value ? b : a));
  return `${unit} from ${points[0].label} to ${last.label}. Highest ${say(peak.value)} on ${peak.label}, latest ${say(last.value)}. Use the arrow keys to read each point.`;
}

function Readout({ point, text, at, before }: { point: ChartPoint | null; text: string; at: number; before: boolean }) {
  if (!point) return null;
  return (
    <div aria-hidden className={`pointer-events-none absolute top-0 rounded-sm bg-canvas px-2.5 py-1.5 whitespace-nowrap type-caption shadow-[var(--shadow-float)] ${before ? "-translate-x-[calc(100%+10px)]" : "translate-x-2.5"}`} style={{ left: at }}>
      <span className="font-medium tabular-nums text-primary">{text}</span> <span className="text-secondary">{point.label}</span>
    </div>
  );
}

/** Without `say`, the lines stay and the numbers go. */
function Grid({ ticks, y, end, say }: { ticks: number[]; y: (value: number) => number; end: number; say?: (n: number) => string }) {
  return ticks.map((tick) => (
    <g key={tick}>
      <line x1={left} x2={end} y1={y(tick)} y2={y(tick)} className="stroke-chart-grid" />
      {say && <text x={left - 8} y={y(tick) + 4} textAnchor="end" className="fill-secondary">{say(tick)}</text>}
    </g>
  ));
}

/** The point being read. */
function Marker({ x, y, bottom }: { x: number; y: number; bottom: number }) {
  return (
    <>
      <line x1={x} x2={x} y1={top} y2={bottom} className="stroke-border" />
      <circle cx={x} cy={y} r={5} className="fill-canvas stroke-primary" strokeWidth={2} />
    </>
  );
}

function EmptyNote({ height, children }: { height: number; children: string }) {
  return <p className="absolute inset-x-0 top-0 flex items-center justify-center text-center type-caption text-secondary" style={{ height }}><span className="bg-canvas px-3 py-1">{children}</span></p>;
}

const keySteps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity };

/** A value over time. Point at it, or focus it and use the arrow keys, to read each day. `empty` keeps the frame and says why. */
export function LineChart({ points, unit, height = 150, lines = 3, empty, money, initialWidth }: {
  points: ChartPoint[]; unit: string; height?: number; lines?: number; empty?: string; money?: boolean; initialWidth?: number;
}) {
  const [frame, width] = useChartWidth(initialWidth);
  const [active, setActive] = useState<number | null>(null);
  const bottom = height - 22;
  const plot = width - left - right;
  const last = points.length - 1;
  const { axis, say, exact } = money ? inDollars : asCount;
  const ticks = lineTicks(empty ? 0 : Math.max(...points.map((p) => p.value)), lines);
  const x = (i: number) => left + (last > 0 ? (i * plot) / last : 0);
  const y = (value: number) => bottom - (value / ticks[lines]) * (bottom - top);
  const line = points.map((p, i) => `${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const dates = [...new Set([0, Math.floor(last / 2), last])];
  const at = active ?? last;
  const shown = active === null ? null : points[at];
  const reading = shown ? exact(shown.value) : "";
  const summary = empty ? `No chart yet: ${empty}` : describe(points, unit, say);

  const point = (e: PointerEvent<SVGSVGElement>) => {
    const at = (e.clientX - e.currentTarget.getBoundingClientRect().left - left) / plot;
    setActive(Math.min(last, Math.max(0, Math.round(at * last))));
  };
  const press = (e: KeyboardEvent) => {
    if (!(e.key in keySteps)) return;
    e.preventDefault();
    setActive((now) => Math.min(last, Math.max(0, (now ?? last) + keySteps[e.key])));
  };

  return (
    <div ref={frame} className="relative w-full min-w-0">
      <svg viewBox={`0 0 ${width} ${height}`} height={height} role="img" aria-label={summary}
        className="focus-ring block w-full rounded-xs type-micro"
        {...(!empty && { tabIndex: 0, onPointerMove: point, onPointerLeave: () => setActive(null), onKeyDown: press, onFocus: () => setActive((now) => now ?? last), onBlur: () => setActive(null) })}>
        <Grid ticks={ticks} y={y} end={width - right} say={empty ? undefined : axis} />
        {dates.map((i) => <text key={i} x={x(i)} y={height - 5} textAnchor="middle" className="fill-secondary">{points[i]?.label}</text>)}
        {!empty && (
          <>
            <polygon points={`${x(0)},${bottom} ${line} ${x(last)},${bottom}`} className="fill-chart-1" opacity={0.1} />
            <polyline points={line} fill="none" className="stroke-chart-1" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={x(last)} cy={y(points[last].value)} r={4.5} className="fill-chart-1 stroke-canvas" strokeWidth={2} />
            <text x={x(last) + 10} y={y(points[last].value) + 4} className="fill-primary font-medium">{say(points[last].value)}</text>
          </>
        )}
        {shown && <Marker x={x(at)} y={y(shown.value)} bottom={bottom} />}
      </svg>
      {empty && <EmptyNote height={bottom}>{empty}</EmptyNote>}
      <Readout point={shown} text={reading} at={x(at)} before={at > last / 2} />
      <span className="sr-only" aria-live="polite">{shown && `${shown.label}: ${reading}`}</span>
    </div>
  );
}
