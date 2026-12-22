"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

export type ChartPoint = { label: string; value: number };

const left = 38;
const right = 52;
const top = 10;

const short = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}K` : String(Math.round(n)));

/** Round steps (1, 2, 2.5 or 5 times a power of ten) that cover the highest value. */
function scale(max: number, lines: number) {
  const rough = Math.max(max, lines) / lines;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * power >= rough && Number.isInteger(m * power)) ?? 10) * power;
  return Array.from({ length: lines + 1 }, (_, i) => i * step);
}

function describe(points: ChartPoint[], unit: string) {
  const last = points[points.length - 1];
  const peak = points.reduce((a, b) => (b.value > a.value ? b : a));
  return `${unit} from ${points[0].label} to ${last.label}. Highest ${short(peak.value)} on ${peak.label}, latest ${short(last.value)}. Use the arrow keys to read each day.`;
}

function useWidth(initial: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.floor(entry.contentRect.width))));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

function Readout({ point, at, before }: { point: ChartPoint; at: number; before: boolean }) {
  return (
    <div aria-hidden className={`pointer-events-none absolute top-0 rounded-sm bg-canvas px-2.5 py-1.5 whitespace-nowrap type-caption shadow-[var(--shadow-float)] ${before ? "-translate-x-[calc(100%+10px)]" : "translate-x-2.5"}`} style={{ left: at }}>
      <span className="font-medium tabular-nums text-primary">{point.value.toLocaleString("en-US")}</span> <span className="text-secondary">{point.label}</span>
    </div>
  );
}

const keySteps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, Home: -Infinity, End: Infinity };

/** A value over time. Point at it, or focus it and use the arrow keys, to read each day. `empty` keeps the frame and says why. */
export function LineChart({ points, unit, height = 150, lines = 3, empty, initialWidth = 916 }: {
  points: ChartPoint[]; unit: string; height?: number; lines?: number; empty?: string; initialWidth?: number;
}) {
  const [frame, width] = useWidth(initialWidth);
  const [active, setActive] = useState<number | null>(null);
  const bottom = height - 22;
  const plot = width - left - right;
  const last = points.length - 1;
  const ticks = scale(empty ? 0 : Math.max(...points.map((p) => p.value)), lines);
  const x = (i: number) => left + (last > 0 ? (i * plot) / last : 0);
  const y = (value: number) => bottom - (value / ticks[lines]) * (bottom - top);
  const line = points.map((p, i) => `${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const dates = [...new Set([0, Math.floor(last / 2), last])];
  const shown = active === null ? null : points[active];
  const summary = empty ? `No chart yet: ${empty}` : describe(points, unit);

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
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={left} x2={width - right} y1={y(tick)} y2={y(tick)} className="stroke-chart-grid" />
            {!empty && <text x={left - 8} y={y(tick) + 4} textAnchor="end" className="fill-secondary">{short(tick)}</text>}
          </g>
        ))}
        {dates.map((i) => <text key={i} x={x(i)} y={height - 5} textAnchor="middle" className="fill-secondary">{points[i]?.label}</text>)}
        {!empty && (
          <>
            <polygon points={`${x(0)},${bottom} ${line} ${x(last)},${bottom}`} className="fill-chart-1" opacity={0.1} />
            <polyline points={line} fill="none" className="stroke-chart-1" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={x(last)} cy={y(points[last].value)} r={4.5} className="fill-chart-1 stroke-canvas" strokeWidth={2} />
            <text x={x(last) + 10} y={y(points[last].value) + 4} className="fill-primary font-medium">{short(points[last].value)}</text>
          </>
        )}
        {shown && active !== null && (
          <>
            <line x1={x(active)} x2={x(active)} y1={top} y2={bottom} className="stroke-border" />
            <circle cx={x(active)} cy={y(shown.value)} r={5} className="fill-canvas stroke-primary" strokeWidth={2} />
          </>
        )}
      </svg>
      {empty && <p className="absolute inset-x-0 top-0 flex items-center justify-center text-center type-caption text-secondary" style={{ height: bottom }}><span className="bg-canvas px-3 py-1">{empty}</span></p>}
      {shown && active !== null && <Readout point={shown} at={x(active)} before={active > last / 2} />}
      <span className="sr-only" aria-live="polite">{shown ? `${shown.label}: ${shown.value}` : ""}</span>
    </div>
  );
}
