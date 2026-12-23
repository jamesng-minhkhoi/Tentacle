import type { ChangeRow } from "@/components/shared";
import { dayLabel, type Trend } from "@/lib/days";
import type { Books } from "@/lib/books";
import { money, utcDay, utcDays, utcMonth, valueAt } from "@/lib/revenue";

export type Stat = { value: string | null; note: string; tone: Trend["tone"]; points?: number[] };
export const notConnected: Stat = { value: null, note: "Not connected", tone: "flat" };
export const missing: Stat = { value: null, note: "RevenueCat didn't send this", tone: "flat" };
const sparks = 8;
const monthAgo = (now: number) => utcDay(now - 30 * 86_400_000);

const known = (values: (number | null)[]) => values.filter((v) => v !== null);
export const signed = (change: number, text: string) => `${change > 0 ? "+" : "−"}${text}`;

function trend(now: number, before: number | null, say: (change: number) => string): Pick<Stat, "note" | "tone"> {
  if (before === null) return { note: "Nothing to compare last month", tone: "flat" };
  const change = now - before;
  if (Math.abs(change) < 0.005) return { note: "Same as last month", tone: "flat" };
  return { note: `${say(change)} vs last month`, tone: change > 0 ? "up" : "down" };
}

/** Adds up every product that has a number. */
const sumAt = (data: Books[], day: string) => {
  const values = known(data.map((d) => valueAt(d.mrrDays, day)));
  return values.length ? values.reduce((a, b) => a + b, 0) : null;
};

export function mrrStat(data: Books[], now: number): Stat {
  if (!data.length) return notConnected;
  const mrr = data.reduce((sum, d) => sum + d.mrr, 0);
  const before = sumAt(data, monthAgo(now));
  const percent = (change: number) => signed(change, before ? `${Math.max(1, Math.round(Math.abs(change / before) * 100))}%` : money(Math.abs(change)));
  return { value: money(mrr), ...trend(mrr, before, percent), points: known(utcDays(now, sparks, 7).map((day) => sumAt(data, day))) };
}

export function payingStat(data: Books | null, now: number): Stat {
  if (!data) return notConnected;
  if (data.paying === null) return missing;
  const days = data.payingDays ?? [];
  return {
    value: data.paying.toLocaleString("en-US"), ...trend(data.paying, valueAt(days, monthAgo(now)), (c) => signed(c, Math.abs(c).toLocaleString("en-US"))),
    points: known(utcDays(now, sparks, 7).map((day) => valueAt(days, day))),
  };
}

const monthName = (month: string, long = false) => new Date(`${month}-01T00:00Z`).toLocaleDateString("en-US", { month: long ? "long" : "short", timeZone: "UTC" });

/** The last whole month: a month that is still running always looks better than it is. */
export function churnStat(data: Books, now: number): Stat & { label: string } {
  const whole = (data.churn ?? []).filter((c) => c.month < utcMonth(now));
  const last = whole.at(-1);
  if (!last) return { label: "Churn", ...(data.churn ? { value: null, note: "No whole month yet", tone: "flat" as const } : missing) };
  const before = whole.find((c) => c.month === utcMonth(Date.parse(`${last.month}-01T00:00Z`), 1));
  const change = before ? Math.round((last.rate - before.rate) * 10) / 10 : 0;
  const note = !before ? "Nothing to compare yet" : change === 0 ? `Same as ${monthName(before.month)}` : `${signed(change, `${Math.abs(change)} pts`)}, getting ${change > 0 ? "worse" : "better"}`;
  return { label: `Churn, ${monthName(last.month, true)}`, value: `${last.rate.toFixed(1)}%`, note, tone: change > 0 ? "down" : change < 0 ? "up" : "flat", points: whole.map((c) => c.rate) };
}

/** One amount a week, ending today. Weeks from before there were numbers are left out. */
export function mrrPerWeek(data: Books, now: number, weeks: number) {
  return utcDays(now, weeks, 7).flatMap((day, i) => {
    const value = i === weeks - 1 ? data.mrr : valueAt(data.mrrDays, day);
    return value === null ? [] : [{ day, label: dayLabel(day), value }];
  });
}

/** Walks from the start of the month to its end. Anything the parts don't explain gets its own row, so the steps always add up. */
export function monthSteps(data: Books, now: number, back: 0 | 1): ChangeRow[] | null {
  const month = utcMonth(now, back);
  const none = { new: 0, returning: 0, upgrades: 0, churned: 0, downgrades: 0 };
  const parts = data.app ? data.months?.find((m) => m.month === month) : none;
  const start = valueAt(data.mrrDays, `${month}-01`);
  const endOf = (days: Books["mrrDays"]) => valueAt(days, back === 0 ? utcDay(now) : `${utcMonth(now)}-01`);
  const end = back === 0 ? data.mrr : endOf(data.mrrDays);
  if (!parts || start === null || end === null) return null;
  // Polar only gives the total, so its whole change is one row.
  const own = data.polar?.recurring ? data.polar.days.map((d) => ({ day: d.day, value: d.mrr })) : null;
  const polar = own ? (endOf(own) ?? 0) - (valueAt(own, `${month}-01`) ?? 0) : 0;
  const steps: [string, number, boolean][] = [
    ["New customers", parts.new, data.app !== null], ["Came back", parts.returning, false], ["Upgrades", parts.upgrades, data.app !== null], ["Churned", -parts.churned, data.app !== null], ["Downgrades", -parts.downgrades, false],
    ["Polar", polar, own !== null],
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
export function newPaying(data: Books | null, now: number, days: number): number | null {
  if (!data?.newPaying) return null;
  const wanted = new Set(utcDays(now, days));
  return data.newPaying.reduce((sum, d) => sum + (wanted.has(d.day) ? d.value : 0), 0);
}
