export type ChangeRow = { label: string; from: number; to: number; text: string; kind: "total" | "add" | "subtract" };
const fills = { total: "bg-chart-total", add: "bg-chart-1", subtract: "bg-chart-loss" };

/** How one total became another, step by step. Every amount is written out, so the bars are decoration. */
export function ChangeChart({ rows }: { rows: ChangeRow[] }) {
  const max = Math.max(...rows.flatMap((r) => [r.from, r.to]), 1);
  const share = (amount: number) => `${(Math.max(0, amount) / max) * 100}%`;
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((row) => (
        <li key={row.label} className="grid grid-cols-[104px_1fr_56px] items-center gap-2.5 type-caption text-primary">
          <span>{row.label}</span>
          <span aria-hidden className="relative h-5">
            {row.from !== row.to && <span className={`absolute inset-y-0 min-w-0.5 rounded-xs ${fills[row.kind]}`} style={{ left: share(Math.min(row.from, row.to)), width: share(Math.abs(row.to - row.from)) }} />}
          </span>
          <span className="text-right font-medium whitespace-nowrap tabular-nums">{row.text}</span>
        </li>
      ))}
    </ul>
  );
}
