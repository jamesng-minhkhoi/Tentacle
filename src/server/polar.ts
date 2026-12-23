import "server-only";
import { utcDay, type PolarData, type PolarDay, type PolarItem, type Seller } from "@/lib/revenue";

export type PolarProblem = "rejected" | "permission" | "offline" | "busy" | "unreadable";
export class PolarError extends Error {
  constructor(readonly kind: PolarProblem, message: string) { super(message); }
}

/** A stand-in for tests and demos. Only this Mac is allowed, and the real token is never read or sent to it. */
export function polarStandIn() {
  const url = process.env.TENTACLE_FAKE_POLAR_URL;
  if (url && !/^http:\/\/127\.0\.0\.1:\d+$/.test(url)) throw new Error("TENTACLE_FAKE_POLAR_URL must be on 127.0.0.1");
  return url;
}

const unreadable = () => new PolarError("unreadable", "Polar sent an answer Tentacle can't read.");

function refused(status: number) {
  if (status === 401) return new PolarError("rejected", "Polar didn't accept this token. It may have expired. Create a new one and paste it here.");
  if (status === 403) return new PolarError("permission", "This token is missing a permission. It needs to read metrics, products and organizations.");
  if (status === 429) return new PolarError("busy", "Polar's request limit is reached. Try again in a minute.");
  if (status >= 500) return new PolarError("offline", "Polar has a problem right now. Try again later.");
  return unreadable();
}

/** Only ever reads: there is no way to send a change through here. */
async function get<T>(key: string, path: string, query: [string, string][] = []): Promise<T> {
  const url = new URL(`${polarStandIn() ?? "https://api.polar.sh"}/v1${path}`);
  url.search = new URLSearchParams(query).toString();
  let response: Response;
  try {
    // Polar keeps each dated version for about nine months. Naming one means an update there can't change these numbers.
    response = await fetch(url, { headers: { Authorization: `Bearer ${key}`, "Polar-Version": "2026-10" }, signal: AbortSignal.timeout(25_000), redirect: "error", cache: "no-store" });
  } catch {
    throw new PolarError("offline", "Can't reach Polar. Check your internet connection.");
  }
  if (!response.ok) throw refused(response.status);
  try { return await response.json() as T; } catch { throw unreadable(); }
}

type Price = { amount_type?: string; price_amount?: number; price_currency?: string; is_archived?: boolean };
type Product = { id: string; name: string; is_recurring: boolean; is_archived: boolean; recurring_interval?: string | null; recurring_interval_count?: number | null; prices?: Price[] };
type Page<T> = { items?: T[]; pagination?: { max_page?: number } };

function priceText(prices: Price[]) {
  const live = prices.filter((p) => !p.is_archived);
  const price = live.find((p) => p.price_currency === "usd") ?? live[0];
  if (price?.amount_type === "free") return "Free";
  if (price?.amount_type === "custom") return "Buyer picks the price";
  if (price?.amount_type !== "fixed" || typeof price.price_amount !== "number") return "Price varies";
  const format = new Intl.NumberFormat("en-US", { style: "currency", currency: price.price_currency ?? "usd" });
  return format.format(price.price_amount / 10 ** (format.resolvedOptions().maximumFractionDigits ?? 2)).replace(/\.00$/, "");
}

/** "One-time · $69" or "Subscription · $145 a year" */
function about(product: Product) {
  const price = priceText(product.prices ?? []);
  if (!product.is_recurring) return `One-time · ${price}`;
  const [count, unit] = [product.recurring_interval_count ?? 1, product.recurring_interval];
  return `Subscription · ${price}${!unit || price === "Free" ? "" : count > 1 ? ` every ${count} ${unit}s` : ` a ${unit}`}`;
}

export async function readItems(key: string): Promise<PolarItem[]> {
  const items: PolarItem[] = [];
  for (let page = 1, last = 1; page <= last && page <= 20; page++) {
    const reply = await get<Page<Product>>(key, "/products/", [["limit", "100"], ["page", String(page)], ["sorting", "name"]]);
    if (!Array.isArray(reply.items)) throw unreadable();
    items.push(...reply.items.map((p) => ({ id: p.id, name: p.name, about: about(p), recurring: p.is_recurring, archived: p.is_archived })));
    last = reply.pagination?.max_page ?? 1;
  }
  return items;
}

/** Tries every permission Tentacle needs, so a missing one shows up when the token is pasted. */
export async function checkToken(key: string): Promise<{ organization: string; items: PolarItem[] }> {
  const { items: organizations } = await get<Page<{ name: string }>>(key, "/organizations/");
  if (!organizations?.[0]) throw new PolarError("rejected", "This token doesn't open any Polar organization.");
  await get(key, "/metrics/limits");
  return { organization: organizations[0].name, items: await readItems(key) };
}

type Period = { timestamp: string } & Record<string, unknown>;

async function periods(key: string, now: number, back: number, products: string[], metrics: string[]) {
  const { periods: list } = await get<{ periods?: Period[] }>(key, "/metrics/", [
    ["start_date", utcDay(now - back * 86_400_000)], ["end_date", utcDay(now)], ["interval", "day"], ["timezone", "UTC"],
    ...products.map((id): [string, string] => ["product_id", id]), ...metrics.map((m): [string, string] => ["metrics", m]),
  ]);
  if (!Array.isArray(list)) throw unreadable();
  return list.map((period) => {
    const at = Date.parse(period.timestamp);
    if (Number.isNaN(at)) throw unreadable();
    return { day: utcDay(at), number: (name: string) => { const value = period[name]; if (typeof value !== "number" || !Number.isFinite(value)) throw unreadable(); return value; } };
  });
}

const daily = [
  "revenue", "net_revenue", "one_time_products_revenue", "one_time_products", "orders", "monthly_recurring_revenue", "active_subscriptions", "new_subscriptions", "churned_subscriptions", "checkouts", "succeeded_checkouts",
];

async function readDays(key: string, now: number, picks: string[]): Promise<PolarDay[]> {
  return (await periods(key, now, 190, picks, daily)).map(({ day, number }) => {
    const oneTime = number("one_time_products_revenue") / 100;
    return {
      day, oneTime, subscriptions: number("revenue") / 100 - oneTime, kept: number("net_revenue") / 100, sold: number("orders"), mrr: number("monthly_recurring_revenue") / 100, paying: number("active_subscriptions"),
      started: number("new_subscriptions") + number("one_time_products"), lost: number("churned_subscriptions"), checkouts: number("checkouts"), paid: number("succeeded_checkouts"),
    };
  });
}

async function readSeller(key: string, now: number, item: PolarItem): Promise<Seller> {
  const days = (await periods(key, now, 62, [item.id], ["revenue", "orders"])).map(({ day, number }) => ({ day, value: number("revenue") / 100, sold: number("orders") }));
  return { name: item.name, days: days.filter((d) => d.value || d.sold) };
}

/** One request, and one more for each product. Polar allows 500 a minute. */
export async function readSales(key: string, items: PolarItem[], now: number): Promise<PolarData> {
  const picks = items.map((i) => i.id);
  const days = await readDays(key, now, picks);
  const sellers: Seller[] = [];
  for (let i = 0; i < items.length; i += 5) sellers.push(...await Promise.all(items.slice(i, i + 5).map((item) => readSeller(key, now, item))));
  return { fetchedAt: now, picks, recurring: items.some((i) => i.recurring) || days.some((d) => d.mrr > 0), days, sellers };
}
