"use client";
import { useState, type KeyboardEvent } from "react";

export type HeatCell = { value: number | null; text: string };

const levels = ["bg-chart-4", "bg-chart-3", "bg-chart-2", "bg-chart-1", "bg-chart-label"];
const moves: Record<string, [number, number]> = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };
const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n));

/** Darker means more. Point at a cell, or focus the grid and use the arrow keys, to read it. */
export function HeatGrid({ columns, rows, cells, summary, less, more }: {
  /** Column names; the first letter is shown. */
  columns: string[]; rows: string[]; cells: HeatCell[][]; summary: string; less: string; more: string;
}) {
  const [active, setActive] = useState<[number, number] | null>(null);
  const max = Math.max(...cells.flat().map((c) => c.value ?? 0), 1);
  const color = (value: number | null) => (value === null ? "bg-chart-empty" : levels[clamp(Math.ceil((value / max) * levels.length) - 1, levels.length - 1)]);
  const press = (e: KeyboardEvent) => {
    const move = moves[e.key];
    if (!move) return;
    e.preventDefault();
    setActive((now) => (now ? [clamp(now[0] + move[0], rows.length - 1), clamp(now[1] + move[1], columns.length - 1)] : [0, 0]));
  };
  const shown = active && `${columns[active[1]]} ${rows[active[0]]}: ${cells[active[0]][active[1]].text}`;
  return (
    <>
      <div role="img" tabIndex={0} aria-label={`${summary}. Use the arrow keys to read each time.`} onKeyDown={press}
        onFocus={() => setActive((now) => now ?? [0, 0])} onBlur={() => setActive(null)} onPointerLeave={() => setActive(null)}
        className="focus-ring grid grid-cols-[34px_repeat(7,1fr)] items-center gap-0.5 rounded-xs type-micro text-secondary">
        <span />
        {columns.map((c) => <span key={c} className="text-center">{c[0]}</span>)}
        {rows.map((row, r) => [
          <span key={row}>{row}</span>,
          ...columns.map((c, i) => (
            <span key={`${row}${c}`} onPointerEnter={() => setActive([r, i])}
              className={`h-[25px] rounded-[5px] ${color(cells[r][i].value)} ${active?.[0] === r && active[1] === i ? "outline-2 outline-primary" : ""}`} />
          )),
        ])}
      </div>
      <div className="flex items-center justify-end gap-1 type-micro text-secondary">
        <span className="mr-auto text-primary" aria-live="polite">{shown}</span>
        {less}{levels.map((level) => <span key={level} aria-hidden className={`h-2.5 w-3.5 rounded-[3px] ${level}`} />)}{more}
      </div>
    </>
  );
}
