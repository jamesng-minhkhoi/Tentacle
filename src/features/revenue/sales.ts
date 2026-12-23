import type { Bar, ChangeRow } from "@/components/shared";
import type { Books } from "@/lib/books";
import { countTrend, dayLabel } from "@/lib/days";
import { money, utcDay, utcMonth, type PolarData, type PolarDay, type SaleDay } from "@/lib/revenue";
import { missing, signed, type Stat } from "./summary";

export type Back = 0 | 1;
const months = [5, 4, 3, 2, 1, 0];
const total = <T extends { day: string }>(days: T[], from: string, to: string, value: (day: T) => number) => days.reduce((sum, d) => sum + (d.day >= from && d.day <= to ? value(d) : 0), 0);
const inMonth = <T extends { day: string }>(days: T[], month: string, value: (day: T) => number) => total(days, `${month}-01`, `${month}-31`, value);
const worth = (d: SaleDay) => d.subscriptions + d.oneTime;
const shortMonth = (month: string) => dayLabel(`${month}-01`).split(" ")[0];

/** A running month is compared with the same days of the month before, so it never looks worse than it is. */
function spans(now: number, back: Back) {
  const [month, before] = [utcMonth(now, back), utcMonth(now, back + 1)];
  const today = utcDay(now).slice(8);
  const lastDay = utcDay(Date.parse(`${utcMonth(now)}-01T00:00Z`) - 1).slice(8);
  const until = today < lastDay ? today : lastDay;
  return {
    month: { from: `${month}-01`, to: `${month}-31` }, before: { from: `${before}-01`, to: back ? `${before}-31` : `${before}-${until}` },
    name: back ? shortMonth(before) : until === "01" ? dayLabel(`${before}-01`) : `${dayLabel(`${before}-01`)}–${Number(until)}`,
  };
}

export function revenueStat({ sales }: Pick<Books, "sales">, now: number, back: Back = 0): Stat {
  if (!sales) return missing;
  const { month, before, name } = spans(now, back);
  const amount = total(sales, month.from, month.to, worth);
  const earlier = total(sales, before.from, before.to, worth);
  const stat = { value: money(amount), points: months.map((m) => inMonth(sales, utcMonth(now, m), worth)) };
  if (earlier <= 0) return { ...stat, note: `Nothing sold ${back ? "in " : ""}${name}`, tone: "flat" };
  const change = Math.round(((amount - earlier) / earlier) * 100);
  return change ? { ...stat, note: `${signed(change, `${Math.abs(change)}%`)} vs ${name}`, tone: change > 0 ? "up" : "down" } : { ...stat, note: `Same as ${name}`, tone: "flat" };
}

/** Six months, oldest first, with the one-time part apart. */
export const revenuePerMonth = (sales: SaleDay[], now: number) => months.map((back) => {
  const month = utcMonth(now, back);
  return { label: shortMonth(month), value: inMonth(sales, month, worth), top: inMonth(sales, month, (d) => d.oneTime) };
});

const ranked = (bars: (Bar & { value: number })[]) => bars.sort((a, b) => b.value - a.value);

/** Which store the money came from. Null when RevenueCat didn't send its part. */
export function sourceBars({ app, polar }: Books, now: number, back: Back): Bar[] | null {
  if (app && !app.sales) return null;
  const month = utcMonth(now, back);
  const row = (label: string, hint: string, value: number) => ({ label, hint, value: Math.max(0, value), text: money(value) });
  return ranked([
    ...(app?.sales ? [row("App Store and Google Play", "RevenueCat", inMonth(app.sales, month, worth))] : []),
    ...(polar ? [row("One-time sales", "Polar", inMonth(polar.days, month, (d) => d.oneTime))] : []),
    ...(polar?.recurring ? [row("Subscriptions", "Polar", inMonth(polar.days, month, (d) => d.subscriptions))] : []),
  ]);
}

/** The five that earned most. Null when RevenueCat didn't send its part. */
export function sellerBars({ app, polar, recurring }: Books, now: number, back: Back): Bar[] | null {
  if (app && !app.sellers) return null;
  const month = utcMonth(now, back);
  const all = [...(app?.sellers ?? []).map((s) => ({ ...s, store: "App stores" })), ...(polar?.sellers ?? []).map((s) => ({ ...s, store: "Polar" }))];
  return ranked(all.map(({ name, store, days }) => {
    const value = inMonth(days, month, (d) => d.value);
    return { label: name, hint: recurring ? store : `${inMonth(days, month, (d) => d.sold)} sold`, value, text: money(value) };
  })).filter((bar) => bar.value > 0).slice(0, 5);
}

const sold = (d: PolarDay) => d.sold;

export function soldStat({ days }: PolarData, now: number, back: Back = 0): Stat {
  const { month, before, name } = spans(now, back);
  const count = total(days, month.from, month.to, sold);
  const { text, tone } = countTrend(count, total(days, before.from, before.to, sold), name);
  return { value: count.toLocaleString("en-US"), note: text, tone, points: months.map((m) => inMonth(days, utcMonth(now, m), sold)) };
}

export function averageSaleStat({ days }: PolarData, now: number, back: Back): Stat {
  const at = (m: number) => { const month = utcMonth(now, m); const count = inMonth(days, month, sold); return count ? inMonth(days, month, worth) / count : null; };
  const [average, before] = [at(back), at(back + 1)];
  if (average === null) return { value: null, note: back ? "No sales that month" : "No sales yet this month", tone: "flat" };
  const change = before === null ? 0 : average - before;
  const than = back ? shortMonth(utcMonth(now, 2)) : "last month";
  const note = before === null ? `No sales ${back ? `in ${than}` : than}` : Math.abs(change) < 0.005 ? `Same as ${than}` : `${signed(change, money(Math.abs(change)))} vs ${than}`;
  return { value: money(average), note, tone: change > 0 ? "up" : change < 0 ? "down" : "flat", points: months.map(at).filter((v) => v !== null) };
}

export function checkoutStat({ days }: PolarData, now: number, back: Back): Stat {
  const at = (m: number) => ({ all: inMonth(days, utcMonth(now, m), (d) => d.checkouts), paid: inMonth(days, utcMonth(now, m), (d) => d.paid) });
  const { all, paid } = at(back);
  if (!all) return { value: null, note: back ? "No checkouts that month" : "No checkouts yet this month", tone: "flat" };
  return { value: `${Math.round((paid / all) * 100)}%`, note: `${paid} of ${all}`, tone: "flat", points: months.map(at).filter((m) => m.all).map((m) => (m.paid / m.all) * 100) };
}

/** What is left after Polar's fees. Null while nothing was sold. */
export function keptSteps({ days }: PolarData, now: number, back: Back): ChangeRow[] | null {
  const month = utcMonth(now, back);
  const [amount, kept] = [inMonth(days, month, worth), inMonth(days, month, (d) => d.kept)];
  if (amount <= 0) return null;
  return [
    { label: "Revenue", from: 0, to: amount, text: money(amount), kind: "total" },
    { label: "Fees", from: amount, to: kept, text: kept === amount ? money(0) : signed(kept - amount, money(Math.abs(amount - kept))), kind: "subtract" },
    { label: "You keep", from: 0, to: kept, text: money(kept), kind: "total" },
  ];
}
