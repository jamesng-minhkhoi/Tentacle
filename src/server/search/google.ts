import "server-only";
import { createSign } from "node:crypto";
import { addDays, daysBetween, host, searchPeriods, type DayCount, type GoogleData, type PageRow, type QueryRow } from "@/lib/search";
import { utcDay } from "@/lib/revenue";
import { ask, askJson, optional, searchStandIn, SourceError } from "./http";

/** What is kept of a service account's key file. `bucket` is Google Play's report folder, when there is one. */
export type GoogleKey = { email: string; key: string; bucket: string | null };
const who = "Google Search Console";
const store = "Google Play";

/** Accepts the whole JSON file, also when a one-line box removed its line breaks. */
export function parseGoogleKey(file: string, bucket: string): GoogleKey | null {
  try {
    const { client_email, private_key } = JSON.parse(file) as { client_email?: unknown; private_key?: unknown };
    if (typeof client_email !== "string" || typeof private_key !== "string" || !private_key.includes("PRIVATE KEY")) return null;
    const name = bucket.trim().replace(/^gs:\/\//, "").split("/")[0];
    if (name && !/^[a-z0-9][\w.-]{2,220}$/.test(name)) return null;
    return { email: client_email, key: private_key, bucket: name || null };
  } catch { return null; }
}

const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

export function googleAssertion(key: GoogleKey, scope: string, now: number) {
  const at = Math.floor(now / 1000);
  const text = `${part({ alg: "RS256", typ: "JWT" })}.${part({ iss: key.email, scope, aud: "https://oauth2.googleapis.com/token", iat: at, exp: at + 3600 })}`;
  try {
    return `${text}.${createSign("RSA-SHA256").update(text).sign(key.key, "base64url")}`;
  } catch { throw new SourceError("rejected", "Google's key file is damaged. Download a new one and paste it again."); }
}

async function signIn(key: GoogleKey, scope: string): Promise<string> {
  const assertion = searchStandIn() ? "stand-in" : googleAssertion(key, `https://www.googleapis.com/auth/${scope}`, Date.now());
  const body = new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }).toString();
  try {
    return (await askJson<{ access_token: string }>("Google", "https://oauth2.googleapis.com/token", { body, type: "application/x-www-form-urlencoded" })).access_token;
  } catch (error) {
    if (error instanceof SourceError && error.kind === "unreadable") throw new SourceError("rejected", "Google didn't accept this key. It may have been deleted. Create a new one.");
    throw error;
  }
}

/** The whole domain when it is there, otherwise the site's own address. */
export function pickProperty(names: string[], site: string): string | null {
  const wanted = host(site);
  return names.find((n) => n === `sc-domain:${wanted}`) ?? names.find((n) => /^https?:/.test(n) && host(n) === wanted) ?? null;
}

type Row = { keys: string[]; clicks: number; impressions: number; position: number };
const reports = (token: string, property: string) => async (from: string, to: string, dimensions: string[], rowLimit: number) =>
  (await askJson<{ rows?: Row[] }>(who, `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(property)}/searchAnalytics/query`,
    { token, type: "application/json", body: JSON.stringify({ startDate: from, endDate: to, dimensions, rowLimit, type: "web", dataState: "final" }) })).rows ?? [];

async function readSearchConsole(token: string, site: string, last: string | null, now: number) {
  const { siteEntry = [] } = await askJson<{ siteEntry?: { siteUrl: string; permissionLevel: string }[] }>(who, "https://www.googleapis.com/webmasters/v3/sites", { token });
  const property = pickProperty(siteEntry.filter((s) => s.permissionLevel !== "siteUnverifiedUser").map((s) => s.siteUrl), site);
  if (!property) return null;
  const read = reports(token, property);
  const today = utcDay(now);
  const from = last ? addDays(last, 1) : addDays(today, -183);
  const rows = from <= today ? await read(from, today, ["date"], 1000) : [];
  const found = new Map(rows.map((r) => [r.keys[0], r.clicks]));
  const until = [...found.keys()].sort().at(-1);
  // Google leaves out days when the site wasn't shown at all. Before the last day it did send, those are real zeros.
  const start = last ? from : [...found.keys()].sort()[0];
  const clicks: DayCount[] = until ? daysBetween(start, until).map((day) => ({ day, value: found.get(day) ?? 0 })) : [];
  const end = until ?? last ?? addDays(today, -3);
  const queries: Record<string, QueryRow[]> = {};
  for (const days of searchPeriods) {
    queries[days] = (await read(addDays(end, 1 - days), end, ["query"], 25)).map(({ keys, ...r }) => ({ query: keys[0], clicks: r.clicks, impressions: r.impressions, position: r.position }));
  }
  const pages: PageRow[] = (await read(addDays(end, -27), end, ["page", "query"], 1000)).map(({ keys, ...r }) => ({ page: keys[0], query: keys[1], clicks: r.clicks, impressions: r.impressions, position: r.position }));
  return { property, clicks, queries, pages };
}

/** Google Play writes these files as UTF-16, one row per country and day. */
export function installsPerDay(file: ArrayBuffer): DayCount[] {
  const bytes = new Uint8Array(file);
  const text = new TextDecoder(bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "utf-8").decode(bytes);
  const [head = "", ...lines] = text.split(/\r?\n/).filter(Boolean);
  const names = head.split(",").map((n) => n.trim());
  const [day, count] = [names.indexOf("Date"), names.indexOf("Daily User Installs")];
  if (day < 0 || count < 0) throw new SourceError("unreadable", "Google Play sent a report Tentacle can't read.");
  const sums = new Map<string, number>();
  for (const cells of lines.map((l) => l.split(","))) sums.set(cells[day], (sums.get(cells[day]) ?? 0) + Number(cells[count] || 0));
  return [...sums].map(([key, value]) => ({ day: key, value })).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d.day) && Number.isFinite(d.value));
}

/** Six months the first time, then this month and the one before it, which may still change. */
async function readPlay(key: GoogleKey, app: string, first: boolean, now: number): Promise<DayCount[] | null> {
  const token = await signIn(key, "devstorage.read_only");
  const date = new Date(now);
  const months = Array.from({ length: first ? 7 : 2 }, (_, back) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - back, 1)).toISOString().slice(0, 7).replace("-", ""));
  const files = await Promise.all(months.map((month) => optional(ask(store,
    `https://storage.googleapis.com/storage/v1/b/${key.bucket}/o/${encodeURIComponent(`stats/installs/installs_${app}_${month}_country.csv`)}`, { token, query: { alt: "media" } }).then((r) => r.arrayBuffer()).then(installsPerDay))));
  const found = files.filter((f) => f !== null);
  return found.length ? found.flat() : null;
}

function nothingToRead(site: string | null, email: string | undefined) {
  if (!site) return new SourceError("permission", "Add this product's website first, so Tentacle knows which one to read.");
  return new SourceError("permission", `This account can't open ${host(site)} in Search Console yet. In Search Console, open Settings, then Users and permissions, and add ${email ?? "its email"} as a restricted user.`);
}

export type GoogleRead = { data: GoogleData; clicks: DayCount[]; installs: DayCount[] };

export async function readGoogle(key: GoogleKey, about: { site: string | null; playApp: string | null; lastClick: string | null; before: GoogleData | null }, now = Date.now()): Promise<GoogleRead> {
  const search = about.site ? await readSearchConsole(await signIn(key, "webmasters.readonly"), about.site, about.lastClick, now) : null;
  const installs = key.bucket && about.playApp ? await readPlay(key, about.playApp, !about.before?.play, now) : null;
  if (!search && !installs) throw nothingToRead(about.site, key.email);
  const { clicks, ...found } = search ?? { property: null, queries: {}, pages: [], clicks: [] };
  return { data: { ...found, play: installs !== null }, clicks, installs: installs ?? [] };
}
