import "server-only";
import { UserError } from "../action";
import { all, db } from "../db";
import { getProduct, getSetting, setSetting } from "../db/products";
import { forgetFailure, readIfDue } from "../freshness";
import { readSecret, writeSecret } from "../secrets";
import type { DayCount, GoogleData, SearchSource } from "@/lib/search";
import type { Product } from "@/lib/types";
import { SourceError, searchStandIn } from "./http";

export type SourceState = "connected" | "key-rejected" | "offline";
export type Saved<T> = { state: SourceState; problem: string | null; fetchedAt: number; data: T };

const keyOf = (productId: string, part: string) => `search:${productId}:${part}`;
type Place = Pick<Product, "id" | "siteUrl" | "folderPath">;
/** Names a read by the address and folder it is for, so one for the old address never joins, blocks or overwrites one for the new. */
const readOf = ({ id, siteUrl, folderPath }: Place, part: string, scope = "") => `${keyOf(id, part)}@${siteUrl} ${folderPath}${scope ? ` ${scope}` : ""}`;

export async function readSaved<T>(productId: string, part: string): Promise<Saved<T> | null> {
  const saved = await getSetting(keyOf(productId, part));
  return saved ? JSON.parse(saved) as Saved<T> : null;
}

export async function save<T>(product: Place, part: string, data: T) {
  await setSetting(keyOf(product.id, part), JSON.stringify({ state: "connected", problem: null, fetchedAt: Date.now(), data } satisfies Saved<T>));
  forgetFailure(readOf(product, part));
}

/** Reads one part unless it is recent. A failure keeps the last good numbers and says what went wrong. */
export async function refreshPart<T>(
  product: Place,
  part: string,
  every: number,
  read: (before: T | null, current: () => Promise<boolean>) => Promise<T | null>,
  extra?: { scope?: string; fetchedAt?: number | null },
): Promise<boolean> {
  const scope = extra?.scope ?? "";
  const baseKey = readOf(product, part);
  const key = readOf(product, part, scope);
  const current = async () => { const now = await getProduct(product.id); return now !== null && readOf(now, part) === baseKey; };
  const before = await readSaved<T>(product.id, part);
  const fetchedAt = extra && "fetchedAt" in extra ? (extra.fetchedAt ?? null) : (before?.fetchedAt ?? null);
  return readIfDue(key, every, fetchedAt, async () => {
    try {
      const data = await read(before?.data ?? null, current);
      if (data === null || !(await current())) return false;
      await save(product, part, data);
      return true;
    } catch (error) {
      if (!(await current())) return false;
      if (!(error instanceof SourceError)) throw error;
      const state = error.kind === "rejected" || error.kind === "permission" ? "key-rejected" : "offline";
      if (before) await setSetting(keyOf(product.id, part), JSON.stringify({ ...before, state, problem: error.message }));
      throw new UserError(error.message);
    }
  });
}

type KeyName = SearchSource | "google-client" | "google-waiting";
const secretOf = (productId: string, source: KeyName) => `search-${source}:${productId}`;

/** Keys hold line breaks and quotes, which Keychain's command line can't take, so they are stored encoded. Made-up keys never reach Keychain. */
export async function writeKey(productId: string, source: KeyName, key: object) {
  const value = Buffer.from(JSON.stringify(key)).toString("base64url");
  await (searchStandIn() ? setSetting(`stand-in:${secretOf(productId, source)}`, value) : writeSecret(secretOf(productId, source), value));
}

export async function readKey<T>(productId: string, source: KeyName): Promise<T> {
  const stored = await (searchStandIn() ? getSetting(`stand-in:${secretOf(productId, source)}`) : readSecret(secretOf(productId, source)));
  if (!stored) throw new SourceError("rejected", "The key is no longer in your Keychain. Paste it again.");
  return JSON.parse(Buffer.from(stored, "base64url").toString("utf8")) as T;
}

export type DayMetric = "clicks" | "installs" | "rating";
export type DaySource = "google" | "app-store" | "google-play";

/** One row per product, source, metric and day. A newer value replaces the old one, because stores correct past days. */
export async function saveDays(productId: string, source: DaySource, metric: DayMetric, days: DayCount[]) {
  if (!days.length) return;
  await (await db()).batch(days.map(({ day, value }) => ({
    sql: "INSERT INTO search_day (product_id, source, metric, day, value) VALUES (?,?,?,?,?) ON CONFLICT(product_id, source, metric, day) DO UPDATE SET value = excluded.value",
    args: [productId, source, metric, day, value],
  })), "write");
}

export const listDays = async (productId: string, source: DaySource, metric: DayMetric): Promise<DayCount[]> =>
  (await all("SELECT day, value FROM search_day WHERE product_id = ? AND source = ? AND metric = ? ORDER BY day", [productId, source, metric])).map((r) => ({ day: String(r.day), value: Number(r.value) }));

export const lastDay = async (productId: string, source: DaySource, metric: DayMetric) => (await listDays(productId, source, metric)).at(-1)?.day ?? null;

export const clearDays = async (productId: string, source: DaySource, metric: DayMetric) =>
  void (await all("DELETE FROM search_day WHERE product_id = ? AND source = ? AND metric = ?", [productId, source, metric]));

/** The website or the folder changed, so what was found there no longer counts. Keys stay, and the next read starts over. */
export async function forgetFound(productId: string, site: boolean) {
  const parts = ["place", "status", "deploy", "pages", "claims", "listing", "store-pages"].map((part) => keyOf(productId, part));
  await all(`DELETE FROM setting WHERE key IN (${parts.map(() => "?").join(",")})`, parts);
  const again = async <T>(part: string, change: (data: T) => T) => {
    const saved = await readSaved<T>(productId, part);
    if (saved) await setSetting(keyOf(productId, part), JSON.stringify({ state: "connected", problem: null, fetchedAt: 0, data: change(saved.data) }));
  };
  await again<object>("cloudflare", () => ({ at: null }));
  if (site) {
    await again<GoogleData>("google", ({ play }) => ({ property: null, queries: {}, pages: [], play }));
    await clearDays(productId, "google", "clicks");
  }
}
