import type { ChangeRow } from "@/components/shared";
import { dayLabel, type Trend } from "@/lib/days";
import { money, utcDay, utcDays, utcMonth, type DayValue, type RevenueData } from "@/lib/revenue";

type Stat = { value: string | null; note: string; tone: Trend["tone"]; points?: number[] };
export const notConnected: Stat = { value: null, note: "Not connected", tone: "flat" };
const missing: Stat = { value: null, note: "RevenueCat didn't send this", tone: "flat" };
const sparks = 8;
const monthAgo = (now: number) => utcDay(now - 30 * 86_400_000);

/** The last amount known on that day. Null before the first one. */
export const valueAt = (days: DayValue[], day: string) => days.findLast((d) => d.day <= day)?.value ?? null;
const known = (values: (number | null)[]) => values.filter((v) => v !== null);
const signed = (change: number, text: string) => `${change > 0 ? "+" : "−"}${text}`;

function trend(now: number, before: number | null, say: (change: number) => string): Pick<Stat, "note" | "tone"> {
  if (before === null) return { note: "Nothing to compare last month", tone: "flat" };
  const change = now - before;
  if (Math.abs(change) < 0.005) return { note: "Same as last month", tone: "flat" };
  return { note: `${say(change)} vs last month`, tone: change > 0 ? "up" : "down" };
}

/** Adds up every product that has a number. */
const sumAt = (data: RevenueData[], day: string) => {
  const values = known(data.map((d) => valueAt(d.mrrDays, day)));
  return values.length ? values.reduce((a, b) => a + b, 0) : null;
};

export function mrrStat(data: RevenueData[], now: number): Stat {
  if (!data.length) return notConnected;
  const mrr = data.reduce((sum, d) => sum + d.mrr, 0);
  const before = sumAt(data, monthAgo(now));
  const percent = (change: number) => signed(change, before ? `${Math.max(1, Math.round(Math.abs(change / before) * 100))}%` : money(Math.abs(change)));
  return { value: money(mrr), ...trend(mrr, before, percent), points: known(utcDays(now, sparks, 7).map((day) => sumAt(data, day))) };
}

export function payingStat(data: RevenueData | null, now: number): Stat {
  if (!data) return notConnected;
  if (data.paying === null) return missing;
  const days = data.payingDays ?? [];
  return {
    value: data.paying.toLocaleString("en-US"), ...trend(data.paying, valueAt(days, monthAgo(now)), (c) => signed(c, Math.abs(c).toLocaleString("en-US"))),
    points: known(utcDays(now, sparks, 7).map((day) => valueAt(days, day))),
  };
}

export function averageStat(data: RevenueData, now: number): Stat {
  if (!data.paying) return { value: null, note: data.paying === 0 ? "No paying users yet" : missing.note, tone: "flat" };
  const at = (day: string) => {
    const users = valueAt(data.payingDays ?? [], day);
    const mrr = valueAt(data.mrrDays, day);
    return users && mrr !== null ? mrr / users : null;
  };
  const average = data.mrr / data.paying;
  return { value: money(average), ...trend(average, at(monthAgo(now)), (c) => signed(c, money(Math.abs(c)))), points: known(utcDays(now, sparks, 7).map(at)) };
}

const monthName = (month: string) => dayLabel(`${month}-01`).split(" ")[0];

/** The last whole month: a month that is still running always looks better than it is. */
export function churnStat(data: RevenueData, now: number): Stat & { label: string } {
  const whole = (data.churn ?? []).filter((c) => c.month < utcMonth(now));
  const last = whole.at(-1);
  if (!last) return { label: "Churn", ...(data.churn ? { value: null, note: "No whole month yet", tone: "flat" as const } : missing) };
  const before = whole.find((c) => c.month === utcMonth(Date.parse(`${last.month}-01T00:00Z`), 1));
  const change = before ? Math.round((last.rate - before.rate) * 10) / 10 : 0;
  const note = !before ? "Nothing to compare yet" : change === 0 ? `Same as ${monthName(before.month)}` : `${signed(change, `${Math.abs(change)} pts`)}, getting ${change > 0 ? "worse" : "better"}`;
  return { label: `Churn, ${monthName(last.month)}`, value: `${last.rate.toFixed(1)}%`, note, tone: change > 0 ? "down" : change < 0 ? "up" : "flat", points: whole.map((c) => c.rate) };
}

/** One amount a week, ending today. Weeks from before RevenueCat had numbers are left out. */
export function mrrPerWeek(data: RevenueData, now: number, weeks: number) {
  return utcDays(now, weeks, 7).flatMap((day, i) => {
    const value = i === weeks - 1 ? data.mrr : valueAt(data.mrrDays, day);
    return value === null ? [] : [{ day, label: dayLabel(day), value }];
  });
}

/** Walks from the start of the month to its end. Anything the parts don't explain gets its own row, so the steps always add up. */
export function monthSteps(data: RevenueData, now: number, back: 0 | 1): ChangeRow[] | null {
  const month = utcMonth(now, back);
  const parts = data.months?.find((m) => m.month === month);
  const start = valueAt(data.mrrDays, `${month}-01`);
  const end = back === 0 ? data.mrr : valueAt(data.mrrDays, `${utcMonth(now)}-01`);
  if (!parts || start === null || end === null) return null;
  const steps: [string, number, boolean][] = [
    ["New customers", parts.new, true], ["Came back", parts.returning, false], ["Upgrades", parts.upgrades, true], ["Churned", -parts.churned, true], ["Downgrades", -parts.downgrades, false],
  ];
  const rest = end - start - steps.reduce((sum, [, amount]) => sum + amount, 0);
  let at = start;
  const rows = [...steps, ["Other changes", Math.abs(rest) < 0.5 ? 0 : rest, false] as const].flatMap(([label, amount, always]): ChangeRow[] => {
    if (!amount && !always) return [];
    const from = at;
    at += amount;
    return [{ label, from, to: at, text: amount ? signed(amount, money(Math.abs(amount))) : money(0), kind: amount < 0 ? "subtract" : "add" }];
  });
  const total = (label: string, amount: number): ChangeRow => ({ label, from: 0, to: amount, text: money(amount), kind: "total" });
  return [total("Start of month", start), ...rows, total(back === 0 ? "Today" : "End of month", end)];
}

/** People who started paying in the last `days` days. */
export function newPaying(data: RevenueData | null, now: number, days: number): number | null {
  if (!data?.newPaying) return null;
  const wanted = new Set(utcDays(now, days));
  return data.newPaying.reduce((sum, d) => sum + (wanted.has(d.day) ? d.value : 0), 0);
}
