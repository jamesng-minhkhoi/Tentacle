import type { ReactNode } from "react";
import { PostThumb } from "@/components/ui";
import type { MediaItem } from "@/lib/types";

export type Bar = { label: string; value: number | null; text: string; hint?: string; thumb?: { media?: MediaItem; text?: string } };

/** Ranked amounts. The number is always written out, so the bar itself is decoration. */
export function BarList({ bars }: { bars: Bar[] }) {
  const max = Math.max(...bars.map((b) => b.value ?? 0), 1);
  return (
    <ul className="flex flex-col gap-3.5">
      {bars.map((bar) => (
        <li key={`${bar.label} ${bar.hint}`} className="flex items-center gap-2.5">
          {bar.thumb && <PostThumb size="mini" media={bar.thumb.media} text={bar.thumb.text} />}
          <div className="min-w-0 flex-1">
            <div className="mb-[5px] flex justify-between gap-3 type-caption text-primary">
              <span className="truncate">{bar.label}{bar.hint && <span className="text-secondary"> · {bar.hint}</span>}</span>
              <span className={`shrink-0 tabular-nums ${bar.value === null ? "text-secondary" : "font-medium"}`}>{bar.text}</span>
            </div>
            <div aria-hidden className="h-2">
              {bar.value !== null && <div className="h-2 rounded-r-[4px] bg-chart-1" style={{ width: `${(bar.value / max) * 100}%` }} />}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

export type FunnelStep = { label: string; value: string | null; note?: string };
const funnelWidths = [100, 72, 50, 33, 20];

/** Steps with no source keep their place in gray. Bar widths show the order, not the amount. */
export function Funnel({ steps }: { steps: FunnelStep[] }) {
  return (
    <ol className="flex flex-col gap-[5px]">
      {steps.map((step, i) => (
        <li key={step.label} className="grid grid-cols-[96px_1fr_104px] items-center gap-2.5 type-caption text-primary">
          <span>{step.label}</span>
          <span aria-hidden className="flex justify-center">
            <span className={`h-[30px] rounded-xs ${step.value === null ? "bg-muted" : "bg-chart-label"}`} style={{ width: `${funnelWidths[i] ?? 20}%` }} />
          </span>
          <span className="text-right">
            {step.value !== null && <span className="block type-compact !font-medium tabular-nums">{step.value}</span>}
            {step.note && <span className="text-secondary">{step.note}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Rows inside a chart panel, 14 apart. */
export function ChartRows({ children }: { children: ReactNode }) {
  return <ul className="flex flex-col gap-3.5">{children}</ul>;
}
