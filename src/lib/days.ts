/** Counting by calendar day, and saying how a number changed. Shared by every overview screen. */
export type Trend = { text: string; tone: "up" | "down" | "flat" };

const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const dayKey = (at: number) => keyOf(new Date(at));

/** `count` day keys, oldest first, ending `back` days before `now`. Steps by calendar day, so clock changes are safe. */
export function dayKeys(now: number, count: number, back = 0): string[] {
  const end = new Date(now);
  return Array.from({ length: count }, (_, i) => keyOf(new Date(end.getFullYear(), end.getMonth(), end.getDate() - back - (count - 1 - i))));
}

export function dayLabel(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Values for `count` periods of `size` days, oldest first. */
export const series = (now: number, count: number, size: number, value: (keys: string[]) => number) =>
  Array.from({ length: count }, (_, i) => value(dayKeys(now, size, (count - 1 - i) * size)));

export function countTrend(current: number, before: number, than: string): Trend {
  if (current === before) return { text: `Same as ${than}`, tone: "flat" };
  return current > before
    ? { text: `${current - before} more than ${than}`, tone: "up" }
    : { text: `${before - current} fewer than ${than}`, tone: "down" };
}
