/** Four round, whole ticks from zero, with room above the highest value for its number. */
export function columnTicks(max: number): number[] {
  const rough = Math.max(max * 1.06, 3) / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * power >= rough && Number.isInteger(m * power)) ?? 10) * power;
  return [0, step, step * 2, step * 3];
}

export const short = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}K` : String(Math.round(n)));
/** "$1,500", and "$20K" once the full number no longer fits beside the chart. */
export const axisMoney = (n: number) => `$${n >= 10_000 ? short(n) : n.toLocaleString("en-US")}`;

/** Round steps (1, 2, 2.5 or 5 times a power of ten) that cover the highest value. */
export function lineTicks(max: number, lines: number) {
  const rough = Math.max(max, lines) / lines;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * power >= rough && Number.isInteger(m * power)) ?? 10) * power;
  return Array.from({ length: lines + 1 }, (_, i) => i * step);
}

/** Moves labels apart, top to bottom, so none sit on each other. */
export function spreadLabels(at: number[], gap: number): number[] {
  const order = at.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < order.length; i++) order[i].y = Math.max(order[i].y, order[i - 1].y + gap);
  return order.toSorted((a, b) => a.i - b.i).map((o) => o.y);
}
