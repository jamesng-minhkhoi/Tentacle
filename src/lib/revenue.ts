/** What Tentacle keeps from RevenueCat. Days and months are in UTC, as RevenueCat counts them. Amounts are US dollars. */
export type DayValue = { day: string; value: number };
/** Every part is a plain amount; whether it adds or subtracts is in its name. */
export type MonthChange = { month: string; new: number; returning: number; upgrades: number; churned: number; downgrades: number };
/** Null means RevenueCat didn't give that number, never zero. */
export type RevenueData = {
  project: string; fetchedAt: number; mrr: number; paying: number | null;
  mrrDays: DayValue[]; payingDays: DayValue[] | null; newPaying: DayValue[] | null;
  months: MonthChange[] | null; churn: { month: string; rate: number }[] | null; plans: { name: string; value: number }[] | null;
};

const day = 86_400_000;
export const utcDay = (at: number) => new Date(at).toISOString().slice(0, 10);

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
