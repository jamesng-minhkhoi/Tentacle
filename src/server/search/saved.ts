import "server-only";
import type { Product } from "@/lib/types";
import { UserError } from "../action";
import { all, db } from "../db";
import { getSetting, setSetting } from "../db/products";
import { forgetFailure, readIfDue } from "../freshness";
import { readSecret, writeSecret } from "../secrets";
import type { DayCount, SearchSource } from "@/lib/search";
import { SourceError, searchStandIn } from "./http";

export type SourceState = "connected" | "key-rejected" | "offline";
export type Saved<T> = { state: SourceState; problem: string | null; fetchedAt: number; data: T };

const keyOf = (productId: string, part: string) => `search:${productId}:${part}`;

export async function readSaved<T>(productId: string, part: string): Promise<Saved<T> | null> {
  const saved = await getSetting(keyOf(productId, part));
  return saved ? JSON.parse(saved) as Saved<T> : null;
}

export async function save<T>(productId: string, part: string, data: T) {
  await setSetting(keyOf(productId, part), JSON.stringify({ state: "connected", problem: null, fetchedAt: Date.now(), data } satisfies Saved<T>));
  forgetFailure(keyOf(productId, part));
}

/** Reads one part unless it is recent. A failure keeps the last good numbers and says what went wrong. */
export async function refreshPart<T>(productId: string, part: string, every: number, read: (before: T | null) => Promise<T | null>): Promise<boolean> {
  const before = await readSaved<T>(productId, part);
  return readIfDue(keyOf(productId, part), every, before?.fetchedAt ?? null, async () => {
    try {
      const data = await read(before?.data ?? null);
      if (data === null) return false;
      await save(productId, part, data);
      return true;
    } catch (error) {
      if (!(error instanceof SourceError)) throw error;
      const state = error.kind === "rejected" || error.kind === "permission" ? "key-rejected" : "offline";
      if (before) await setSetting(keyOf(productId, part), JSON.stringify({ ...before, state, problem: error.message }));
      throw new UserError(error.message);
    }
  });
}

type KeyName = SearchSource | "google-client";
const secretOf = (productId: string, source: KeyName) => `search-${source}:${productId}`;

/** Keys hold line breaks and quotes, which Keychain's command line can't take, so they are stored encoded. Made-up keys never reach Keychain. */
export async function writeKey(productId: string, source: KeyName, key: object) {
  const value = Buffer.from(JSON.stringify(key)).toString("base64url");
  await (searchStandIn() ? setSetting(`stand-in:${secretOf(productId, source)}`, value) : writeSecret(secretOf(productId, source), value));
}

export async function readKey<T>(product: Product, source: KeyName): Promise<T> {
  const stored = await (searchStandIn() ? getSetting(`stand-in:${secretOf(product.id, source)}`) : readSecret(secretOf(product.id, source)));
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
