/** What Tentacle keeps from RevenueCat and Polar. Days and months are in UTC, as both count them. Amounts are US dollars, before store fees. */
export type DayValue = { day: string; value: number };
/** Every part is a plain amount; whether it adds or subtracts is in its name. */
export type MonthChange = { month: string; new: number; returning: number; upgrades: number; churned: number; downgrades: number };
export type SaleDay = { day: string; subscriptions: number; oneTime: number };
/** One thing that was sold, with only the days it sold on. */
export type Seller = { name: string; days: { day: string; value: number; sold: number }[] };
export type ChurnMonth = { month: string; rate: number; active: number; lost: number };
/** Null means RevenueCat didn't give that number, never zero. */
export type RevenueData = {
  project: string; fetchedAt: number; mrr: number; paying: number | null;
  mrrDays: DayValue[]; payingDays: DayValue[] | null; newPaying: DayValue[] | null;
  months: MonthChange[] | null; churn: ChurnMonth[] | null; sales: SaleDay[] | null; sellers: Seller[] | null;
};

/** `kept` is after Polar's fees. `paid` counts the checkouts that ended in a sale. */
export type PolarDay = SaleDay & { kept: number; sold: number; mrr: number; paying: number; started: number; lost: number; checkouts: number; paid: number };
/** `picks` are the Polar products these numbers cover. */
export type PolarData = { fetchedAt: number; picks: string[]; /** Whether any of it is a subscription. */ recurring: boolean; days: PolarDay[]; sellers: Seller[] };
export type PolarItem = { id: string; name: string; /** "One-time · $69" */ about: string; recurring: boolean; archived: boolean };

const day = 86_400_000;
export const utcDay = (at: number) => new Date(at).toISOString().slice(0, 10);

/** The last amount known on that day. Null before the first one. */
export const valueAt = (days: DayValue[], day: string) => days.findLast((d) => d.day <= day)?.value ?? null;

/** `count` days ending today, `step` days apart, oldest first. */
export const utcDays = (now: number, count: number, step = 1) => Array.from({ length: count }, (_, i) => utcDay(now - (count - 1 - i) * step * day));

/** "2026-12", `back` months ago. */
export function utcMonth(now: number, back = 0) {
  const date = new Date(now);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - back, 1)).toISOString().slice(0, 7);
}

/** "$1,320", with cents for small amounts. */
export function money(amount: number) {
  const cents = Math.abs(amount) < 100 && !Number.isInteger(amount) ? 2 : 0;
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: cents, maximumFractionDigits: cents }).format(amount).replace("-", "−");
}
