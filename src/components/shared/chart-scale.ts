/** Four round, whole ticks from zero, with room above the highest value for its number. */
export function columnTicks(max: number): number[] {
  const rough = Math.max(max * 1.06, 3) / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * power >= rough && Number.isInteger(m * power)) ?? 10) * power;
  return [0, step, step * 2, step * 3];
}
