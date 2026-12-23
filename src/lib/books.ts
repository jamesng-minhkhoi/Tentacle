import { utcDay, valueAt, type ChurnMonth, type DayValue, type MonthChange, type PolarData, type RevenueData, type SaleDay } from "./revenue";

/** One product's money, from every store it sells in. Null means a store didn't give that number, never zero. */
export type Books = {
  app: RevenueData | null; polar: PolarData | null; /** The oldest of the numbers in here. */ fetchedAt: number; /** False when it only has one-time sales. */ recurring: boolean;
  mrr: number; paying: number | null; mrrDays: DayValue[]; payingDays: DayValue[] | null; newPaying: DayValue[] | null;
  months: MonthChange[] | null; churn: ChurnMonth[] | null; sales: SaleDay[] | null;
};

const allDays = (...lists: { day: string }[][]) => [...new Set(lists.flatMap((list) => list.map((d) => d.day)))].sort();
const on = (days: DayValue[], day: string) => days.find((d) => d.day === day)?.value ?? 0;

/** For amounts that hold until they change, such as MRR. */
const addLevels = (a: DayValue[] | null, b: DayValue[]) => a && allDays(a, b).map((day) => ({ day, value: (valueAt(a, day) ?? 0) + (valueAt(b, day) ?? 0) }));
/** For things that happen on a day, such as a sale. */
const addEvents = (a: DayValue[] | null, b: DayValue[]) => a && allDays(a, b).map((day) => ({ day, value: on(a, day) + on(b, day) }));

function addSales(a: SaleDay[] | null, b: SaleDay[]): SaleDay[] | null {
  return a && allDays(a, b).map((day) => {
    const both = [a.find((d) => d.day === day), b.find((d) => d.day === day)];
    const sum = (part: "subscriptions" | "oneTime") => both.reduce((total, d) => total + (d?.[part] ?? 0), 0);
    return { day, subscriptions: sum("subscriptions"), oneTime: sum("oneTime") };
  });
}

/** Counted as RevenueCat does: who left in a month, out of who was paying when it started. */
function polarChurn({ days }: PolarData): ChurnMonth[] {
  const paying = days.map((d) => ({ day: d.day, value: d.paying }));
  return [...Map.groupBy(days, (d) => d.day.slice(0, 7))].flatMap(([month, those]) => {
    const active = valueAt(paying, utcDay(Date.parse(`${month}-01T00:00Z`) - 1)) ?? 0;
    const lost = those.reduce((sum, d) => sum + d.lost, 0);
    return active > 0 ? [{ month, active, lost, rate: (lost / active) * 100 }] : [];
  });
}

function addChurn(a: ChurnMonth[] | null, b: ChurnMonth[]): ChurnMonth[] | null {
  return a && [...Map.groupBy([...a, ...b], (m) => m.month)].sort(([x], [y]) => x.localeCompare(y)).map(([month, those]) => {
    const active = those.reduce((sum, m) => sum + m.active, 0);
    const lost = those.reduce((sum, m) => sum + m.lost, 0);
    return { month, active, lost, rate: (lost / active) * 100 };
  });
}

function polarBooks(polar: PolarData): Books {
  const by = (pick: (day: PolarData["days"][number]) => number) => polar.days.map((d) => ({ day: d.day, value: pick(d) }));
  const last = polar.days.at(-1);
  return {
    app: null, polar, fetchedAt: polar.fetchedAt, recurring: polar.recurring, mrr: last?.mrr ?? 0, paying: last?.paying ?? 0, mrrDays: by((d) => d.mrr), payingDays: by((d) => d.paying),
    newPaying: by((d) => d.started), months: null, churn: polarChurn(polar), sales: polar.days.map(({ day, subscriptions, oneTime }) => ({ day, subscriptions, oneTime })),
  };
}

function appBooks(app: RevenueData): Books {
  const { fetchedAt, mrr, paying, mrrDays, payingDays, newPaying, months, churn, sales } = app;
  return { app, polar: null, fetchedAt, recurring: true, mrr, paying, mrrDays, payingDays, newPaying, months, churn, sales };
}

/** Adds the stores up. A number one of them didn't give stays unknown, so a total is never quietly too small. */
export function toBooks(app: RevenueData | null, polar: PolarData | null): Books | null {
  if (!app) return polar && polarBooks(polar);
  const store = appBooks(app);
  if (!polar) return store;
  const own = polarBooks(polar);
  return {
    app, polar, fetchedAt: Math.min(app.fetchedAt, polar.fetchedAt), recurring: true, mrr: store.mrr + own.mrr, paying: store.paying === null ? null : store.paying + (own.paying ?? 0),
    mrrDays: addLevels(store.mrrDays, own.mrrDays) ?? [], payingDays: addLevels(store.payingDays, own.payingDays ?? []), newPaying: addEvents(store.newPaying, own.newPaying ?? []),
    months: store.months, churn: addChurn(store.churn, own.churn ?? []), sales: addSales(store.sales, own.sales ?? []),
  };
}
