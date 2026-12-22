"use client";
import { money } from "@/lib/revenue";
import { axisMoney, lineTicks, spreadLabels } from "./chart-scale";
import type { SeriesColor } from "./chart-stat";
import { useChartWidth } from "./use-chart-width";

/** One line. Null where there was no number yet. */
export type ChartSeries = { name: string; color: SeriesColor; values: (number | null)[] };
const inks: Record<SeriesColor, [line: string, dot: string]> = {
  blue: ["stroke-chart-1", "fill-chart-1"], orange: ["stroke-chart-alt", "fill-chart-alt"], deep: ["stroke-chart-label", "fill-chart-label"], light: ["stroke-chart-2", "fill-chart-2"],
};
const left = 38;
const right = 96;
const top = 10;

/** Amounts of money for several products over the same dates. Each line carries its own name, so color is never the only clue. */
export function SeriesChart({ labels, series, unit, height = 220 }: { labels: string[]; series: ChartSeries[]; unit: string; height?: number }) {
  const [frame, width] = useChartWidth(916);
  const bottom = height - 22;
  const last = labels.length - 1;
  const ticks = lineTicks(Math.max(0, ...series.flatMap((s) => s.values.map((v) => v ?? 0))), 3);
  const x = (i: number) => left + (last > 0 ? (i * (width - left - right)) / last : 0);
  const y = (value: number) => bottom - (value / ticks[3]) * (bottom - top);
  const drawn = series.flatMap((s) => { const value = s.values[last]; return value === null || value === undefined ? [] : [{ ...s, value }]; });
  const tags = spreadLabels(drawn.map((s) => y(s.value)), 28);
  return (
    <div ref={frame} className="w-full min-w-0">
      <svg viewBox={`0 0 ${width} ${height}`} height={height} role="img" className="block w-full type-micro"
        aria-label={`${unit} from ${labels[0]} to ${labels[last]}. ${drawn.map((s) => `${s.name} ${money(s.value)}`).join(", ")}.`}>
        {ticks.map((tick) => (
          <g key={tick}>
            <line x1={left} x2={width - right} y1={y(tick)} y2={y(tick)} className="stroke-chart-grid" />
            <text x={left - 8} y={y(tick) + 4} textAnchor="end" className="fill-secondary">{axisMoney(tick)}</text>
          </g>
        ))}
        {[...new Set([0, Math.floor(last / 2), last])].map((i) => <text key={i} x={x(i)} y={height - 5} textAnchor="middle" className="fill-secondary">{labels[i]}</text>)}
        {drawn.map((s, i) => (
          <g key={s.name}>
            <polyline points={s.values.flatMap((v, at) => (v === null ? [] : [`${x(at).toFixed(1)},${y(v).toFixed(1)}`])).join(" ")} fill="none" className={inks[s.color][0]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={x(last)} cy={y(s.value)} r={4.5} className={`stroke-canvas ${inks[s.color][1]}`} strokeWidth={2} />
            <text x={x(last) + 10} y={tags[i] + 2} className="fill-primary font-medium">{money(s.value)}</text>
            <text x={x(last) + 10} y={tags[i] + 15} className="fill-secondary">{s.name.length > 14 ? `${s.name.slice(0, 13)}…` : s.name}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}
