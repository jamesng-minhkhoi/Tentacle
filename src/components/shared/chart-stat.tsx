import { SubtleNumber } from "@/components/ui";

export type SeriesColor = "blue" | "orange" | "deep" | "light";
const inks: Record<SeriesColor, string> = {
  blue: "fill-chart-1 stroke-chart-1", orange: "fill-chart-alt stroke-chart-alt", deep: "fill-chart-label stroke-chart-label", light: "fill-chart-2 stroke-chart-2",
};
export const seriesColors = Object.keys(inks) as SeriesColor[];

/** Decorative: the number next to it carries the meaning. Without points it keeps its place as a flat gray line. */
export function Sparkline({ points, width = 74, color = "blue" }: { points?: number[]; width?: number; color?: SeriesColor }) {
  if (!points || points.length < 2) {
    return <svg width={width} height={26} aria-hidden className="shrink-0"><line x1={2} x2={width - 6} y1={22} y2={22} className="stroke-border" strokeWidth={2} strokeLinecap="round" /></svg>;
  }
  const low = Math.min(...points);
  const spread = Math.max(...points) - low || 1;
  const at = points.map((p, i) => [2 + (i * (width - 8)) / (points.length - 1), 22 - ((p - low) / spread) * 18] as const);
  const [x, y] = at[at.length - 1];
  return (
    <svg width={width} height={26} aria-hidden className={`shrink-0 ${inks[color]}`}>
      <polyline points={at.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" ")} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x} cy={y} r={3.5} stroke="none" />
    </svg>
  );
}

const tones = { up: "text-success", down: "text-danger", flat: "text-secondary" };

/** One number, where it is heading, and what changed. `value` null means the number is unknown, never zero. */
export function TrendStat({ label, value, note, tone = "flat", points, chart = true }: {
  label: string; value: string | null; note: string; tone?: keyof typeof tones; points?: number[]; /** Off for a word, such as Up, that has no history to draw. */ chart?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5 rounded-lg bg-surface px-4 py-3.5">
      <div className="type-caption text-secondary">{label}</div>
      <div className="flex items-end justify-between gap-1.5">
        <div className={`type-heading !leading-[28px] tabular-nums ${value === null ? "text-secondary" : "text-primary"}`}>
          {value === null ? <><span aria-hidden>—</span><span className="sr-only">Unknown</span></> : <SubtleNumber value={value} />}
        </div>
        {chart && <Sparkline points={value === null ? undefined : points} />}
      </div>
      <div className={`type-caption ${tones[tone]}`}>{note}</div>
    </div>
  );
}
