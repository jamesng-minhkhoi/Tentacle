import "server-only";
import { utcDay, type ChurnMonth, type DayValue, type MonthChange, type RevenueData, type SaleDay, type Seller } from "@/lib/revenue";

export type RevenueCatProblem = "rejected" | "permission" | "offline" | "busy" | "unreadable";
export class RevenueCatError extends Error {
  constructor(readonly kind: RevenueCatProblem, message: string) { super(message); }
}

/** A stand-in for tests and demos. Only this Mac is allowed, and the real key is never read or sent to it. */
export function revenueCatStandIn() {
  const url = process.env.TENTACLE_FAKE_REVENUECAT_URL;
  if (url && !/^http:\/\/127\.0\.0\.1:\d+$/.test(url)) throw new Error("TENTACLE_FAKE_REVENUECAT_URL must be on 127.0.0.1");
  return url;
}

const unreadable = () => new RevenueCatError("unreadable", "RevenueCat sent an answer Tentacle can't read.");

function refused(status: number) {
  if (status === 401) return new RevenueCatError("rejected", "RevenueCat didn't accept this key. Copy it again, and check it's a V2 secret key.");
  if (status === 403) return new RevenueCatError("permission", "This key is missing a permission. It needs to read overview metrics, charts and projects.");
  if (status === 429) return new RevenueCatError("busy", "RevenueCat's request limit is reached. Try again in a minute.");
  if (status >= 500) return new RevenueCatError("offline", "RevenueCat has a problem right now. Try again later.");
  return unreadable();
}

/** Only ever reads: there is no way to send a change through here. */
async function get<T>(key: string, path: string, query: Record<string, string> = {}): Promise<T> {
  const url = new URL(`${revenueCatStandIn() ?? "https://api.revenuecat.com"}/v2${path}`);
  url.search = new URLSearchParams(query).toString();
  let response: Response;
  try {
    response = await fetch(url, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(25_000), redirect: "error", cache: "no-store" });
  } catch {
    throw new RevenueCatError("offline", "Can't reach RevenueCat. Check your internet connection.");
  }
  if (!response.ok) throw refused(response.status);
  try { return await response.json() as T; } catch { throw unreadable(); }
}

type Named = { display_name?: string; is_total?: boolean };
export type ChartReply = { resolution?: string; values?: unknown[]; measures?: Named[]; segments?: Named[] };
type Row = { at: number; measure: number; segment: number; value: number };

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const toTime = (value: unknown) => (isNumber(value) ? (value > 1e11 ? value : value * 1000) : typeof value === "string" ? Date.parse(value) : NaN);

function objectRow(row: Record<string, unknown>): Row[] {
  const at = toTime(row.cohort ?? row.date);
  return Number.isNaN(at) || !isNumber(row.value) ? [] : [{ at, measure: isNumber(row.measure) ? row.measure : 0, segment: isNumber(row.segment) ? row.segment : 0, value: row.value }];
}

function listRow([time, ...cells]: unknown[], segmented: boolean): Row[] {
  const at = toTime(time);
  if (Number.isNaN(at)) return [];
  return cells.flatMap((cell, i) => {
    if (Array.isArray(cell)) return cell.flatMap((value, measure) => (isNumber(value) ? [{ at, measure, segment: i, value }] : []));
    return isNumber(cell) ? [{ at, measure: segmented ? 0 : i, segment: segmented ? i : 0, value: cell }] : [];
  });
}

/** RevenueCat describes chart rows loosely, so both of its shapes are read, and anything else is refused rather than guessed. */
export function chartRows(reply: ChartReply, segmented = false): Row[] {
  if (!Array.isArray(reply.values)) throw unreadable();
  const rows = reply.values.flatMap((row) => (Array.isArray(row) ? listRow(row, segmented) : row && typeof row === "object" ? objectRow(row as Record<string, unknown>) : []));
  if (reply.values.length && !rows.length) throw unreadable();
  return rows.sort((a, b) => a.at - b.at);
}

function measureAt(reply: ChartReply, name: RegExp): number {
  const names = (reply.measures ?? []).map((m) => m.display_name ?? "");
  const found = names.findIndex((n) => name.test(n));
  if (found >= 0) return found;
  if (names.length <= 1 && !names[0]) return 0;
  throw unreadable();
}

function perDay(reply: ChartReply, name: RegExp): DayValue[] {
  const measure = measureAt(reply, name);
  return chartRows(reply).filter((r) => r.measure === measure).map((r) => ({ day: utcDay(r.at), value: r.value }));
}

/** One number per named measure, per month. Every measure must be there. */
function perMonth<K extends string>(reply: ChartReply, names: Record<K, RegExp>): ({ month: string } & Record<K, number>)[] {
  const listed = (reply.measures ?? []).map((m) => m.display_name ?? "");
  const keys = (Object.keys(names) as K[]).map((key) => [key, listed.findIndex((n) => names[key].test(n))] as const);
  if (keys.some(([, at]) => at < 0)) throw unreadable();
  return [...Map.groupBy(chartRows(reply), (r) => utcDay(r.at).slice(0, 7))].map(([month, rows]) => ({
    month, ...Object.fromEntries(keys.map(([key, at]) => [key, Math.abs(rows.find((r) => r.measure === at)?.value ?? 0)])) as Record<K, number>,
  }));
}

const months = (reply: ChartReply): MonthChange[] =>
  perMonth(reply, { new: /^new\b/i, returning: /^resub/i, upgrades: /^expansion/i, churned: /^churned/i, downgrades: /^contraction/i });

const churn = (reply: ChartReply): ChurnMonth[] => perMonth(reply, { active: /^actives?\b/i, lost: /^churned/i })
  .flatMap((m) => (m.active > 0 ? [{ month: m.month, rate: (m.lost / m.active) * 100, active: m.active, lost: m.lost }] : []));

type Part = { at: number; name: string; total: boolean; sold: boolean; value: number };

/** The revenue chart split into named parts, with its "Total" marked. */
function revenueParts(reply: ChartReply): Part[] {
  const measure = measureAt(reply, /^revenue$/i);
  const counts = (reply.measures ?? []).findIndex((m) => /^transactions$/i.test(m.display_name ?? ""));
  return chartRows(reply, true).filter((r) => r.measure === measure || r.measure === counts).map((r) => {
    const segment = reply.segments?.[r.segment];
    if (!segment?.display_name) throw unreadable();
    return { at: r.at, name: segment.display_name, total: Boolean(segment.is_total) || /^total$/i.test(segment.display_name), sold: r.measure !== measure, value: r.value };
  });
}

const sumOf = (parts: Part[]) => parts.reduce((sum, p) => sum + p.value, 0);

/** Anything that isn't a subscription, such as a one-time purchase, counts as one-time. */
function saleDays(reply: ChartReply): SaleDay[] {
  return [...Map.groupBy(revenueParts(reply).filter((p) => !p.sold), (p) => utcDay(p.at))].map(([day, parts]) => {
    const subscriptions = sumOf(parts.filter((p) => !p.total && /subscription|renewal|product change/i.test(p.name)));
    const total = parts.find((p) => p.total);
    return { day, subscriptions, oneTime: (total ? total.value : sumOf(parts)) - subscriptions };
  });
}

function bestSellers(reply: ChartReply): Seller[] {
  return [...Map.groupBy(revenueParts(reply).filter((p) => !p.total && p.value), (p) => p.name)].map(([name, parts]) => ({
    name, days: [...Map.groupBy(parts, (p) => utcDay(p.at))].map(([day, those]) => ({ day, value: sumOf(those.filter((p) => !p.sold)), sold: sumOf(those.filter((p) => p.sold)) })),
  }));
}

/** A number RevenueCat can't give is left out. A bad key or no connection stops the whole read, so the last good numbers stay. */
async function optional<T>(work: Promise<T>): Promise<T | null> {
  try { return await work; } catch (error) {
    if (error instanceof RevenueCatError && error.kind === "unreadable") return null;
    throw error;
  }
}

type Overview = { metrics?: { id?: string; name?: string; value?: number }[] };
type Options = { resolutions?: { id: string; display_name: string }[] };
const metric = (overview: Overview, id: string, name: string) => {
  const value = overview.metrics?.find((m) => m.id === id || m.name?.toLowerCase() === name)?.value;
  return isNumber(value) ? value : null;
};

/** A secret key belongs to one project, so the project never has to be typed. */
export async function findProject(key: string): Promise<{ id: string; name: string }> {
  const { items } = await get<{ items?: { id: string; name: string }[] }>(key, "/projects");
  if (!Array.isArray(items)) throw unreadable();
  if (items.length !== 1) throw new RevenueCatError("rejected", "Use a secret key made inside one RevenueCat project, so Tentacle knows which app it is for.");
  return { id: items[0].id, name: items[0].name };
}

const history = 190; // days: 26 weeks for Home, and a little room

/** Nine requests; RevenueCat allows 25 a minute. */
export async function readRevenue(key: string, project: { id: string; name: string }, now: number): Promise<RevenueData> {
  const base = `/projects/${encodeURIComponent(project.id)}`;
  const options = await get<Options>(key, `${base}/charts/mrr/options`);
  const chart = async (name: string, size: "day" | "month", back: number, more: Record<string, string> = {}) => {
    const resolution = options.resolutions?.find((r) => r.display_name.toLowerCase() === size)?.id;
    if (resolution === undefined) throw unreadable();
    const reply = await get<ChartReply>(key, `${base}/charts/${name}`, { currency: "USD", resolution, start_date: utcDay(now - back * 86_400_000), end_date: utcDay(now), ...more });
    if (reply.resolution && ![size, resolution].includes(reply.resolution.toLowerCase())) throw unreadable();
    return reply;
  };
  const [overview, mrrDays, payingDays, newPaying, changes, lost, sales, sellers] = await Promise.all([
    get<Overview>(key, `${base}/metrics/overview`, { currency: "USD" }),
    chart("mrr", "day", history).then((r) => perDay(r, /^(mrr|monthly recurring revenue)$/i)),
    optional(chart("actives", "day", history).then((r) => perDay(r, /^actives?( subscriptions)?$/i))),
    optional(chart("actives_new", "day", 95).then((r) => perDay(r, /^(new|total)\b/i))),
    optional(chart("mrr_movement", "month", 75, { expand_periods: "true" }).then(months)),
    optional(chart("churn", "month", 130, { expand_periods: "true" }).then(churn)),
    optional(chart("revenue", "day", history, { segment: "transaction_type", limit_num_segments: "20" }).then(saleDays)),
    optional(chart("revenue", "day", 62, { segment: "product_id", limit_num_segments: "20" }).then(bestSellers)),
  ]);
  const mrr = metric(overview, "mrr", "mrr") ?? mrrDays.at(-1)?.value;
  if (mrr === undefined) throw unreadable();
  return {
    project: project.name, fetchedAt: now, mrr, paying: metric(overview, "active_subscriptions", "active subscriptions") ?? payingDays?.at(-1)?.value ?? null,
    mrrDays, payingDays, newPaying, months: changes, churn: lost, sales, sellers,
  };
}
