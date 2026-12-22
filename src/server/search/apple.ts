import "server-only";
import { createPrivateKey, sign } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { addDays, daysBetween, type AppleData, type DayCount, type Keywords, type StoreListing } from "@/lib/search";
import { utcDay } from "@/lib/revenue";
import { ask, askJson, inTurns, optional, searchStandIn, SourceError } from "./http";

export type AppleKey = { issuer: string; keyId: string; vendor: string; key: string };
const who = "App Store Connect";
const api = "https://api.appstoreconnect.apple.com/v1";

/** Accepts the .p8 file's text, also when a one-line box removed its line breaks. */
export function parseAppleKey(input: { issuer: string; keyId: string; vendor: string; key: string }): AppleKey | null {
  const [issuer, keyId, vendor] = [input.issuer, input.keyId, input.vendor].map((v) => v.trim());
  const key = input.key.replace(/-----(BEGIN|END) PRIVATE KEY-----/g, "").replace(/\s+/g, "");
  if (!/^[0-9a-f-]{36}$/i.test(issuer) || !/^[A-Z0-9]{8,12}$/.test(keyId) || !/^\d{6,12}$/.test(vendor)) return null;
  return /^[A-Za-z0-9+/=]{100,1000}$/.test(key) ? { issuer, keyId, vendor, key } : null;
}

const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

/** Apple allows 20 minutes at most. */
export function appleToken(key: AppleKey, now: number) {
  if (searchStandIn()) return "stand-in";
  const at = Math.floor(now / 1000);
  const text = `${part({ alg: "ES256", kid: key.keyId, typ: "JWT" })}.${part({ iss: key.issuer, iat: at, exp: at + 900, aud: "appstoreconnect-v1" })}`;
  try {
    const secret = createPrivateKey({ key: Buffer.from(key.key, "base64"), format: "der", type: "pkcs8" });
    return `${text}.${sign("sha256", Buffer.from(text), { key: secret, dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
  } catch { throw new SourceError("rejected", "Apple's key file is damaged. Download it again from App Store Connect, or create a new key."); }
}

const firstDownloads = new Set(["1", "1-B", "F1-B", "1E", "1EP", "1EU", "1F", "1T", "F1"]);

/** First downloads of one app. Updates and repeat downloads are left out. */
export function unitsIn(report: string, appId: string): number {
  const [head = "", ...lines] = report.split(/\r?\n/).filter(Boolean);
  const names = head.split("\t").map((n) => n.trim());
  const [units, type, app] = ["Units", "Product Type Identifier", "Apple Identifier"].map((n) => names.indexOf(n));
  if (units < 0 || type < 0 || app < 0) throw new SourceError("unreadable", "Apple sent a report Tentacle can't read.");
  return lines.map((l) => l.split("\t")).filter((c) => c[app]?.trim() === appId && firstDownloads.has(c[type]?.trim())).reduce((sum, c) => sum + Number(c[units] || 0), 0);
}

async function readDay(token: string, vendor: string, appId: string, day: string): Promise<DayCount & { empty: boolean }> {
  try {
    const response = await ask(who, `${api}/salesReports`, { token, query: {
      "filter[frequency]": "DAILY", "filter[reportType]": "SALES", "filter[reportSubType]": "SUMMARY", "filter[vendorNumber]": vendor, "filter[reportDate]": day, "filter[version]": "1_0",
    } });
    const bytes = Buffer.from(await response.arrayBuffer());
    return { day, value: unitsIn((bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes) : bytes).toString("utf8"), appId), empty: false };
  } catch (error) {
    if (error instanceof SourceError && error.kind === "missing") return { day, value: 0, empty: true };
    throw error;
  }
}

/** Half a year the first time; then new days, plus the last three, which Apple may still correct. */
async function readInstalls(token: string, vendor: string, appId: string, last: string | null, now: number): Promise<DayCount[]> {
  const today = utcDay(now);
  const days = daysBetween(last ? addDays(last, -2) : addDays(today, -182), addDays(today, -1));
  const read = await inTurns(days, 6, (day) => readDay(token, vendor, appId, day));
  // Apple answers "not found" both for a day without sales and for a report that isn't ready. Only days before a real report are surely zero.
  const until = read.findLast((d) => !d.empty)?.day;
  const from = last ?? read.find((d) => !d.empty)?.day;
  return until && from ? read.filter((d) => d.day <= until && (last !== null || d.day >= from)).map(({ day, value }) => ({ day, value })) : [];
}

type Item<T> = { id: string; attributes: T };
type List<T, I = unknown> = { data?: Item<T>[]; included?: Item<I>[] };
type Info = { locale: string; name?: string | null; subtitle?: string | null };
type Version = { locale: string; keywords?: string | null };

async function readKeywords(token: string, appId: string): Promise<Keywords[]> {
  const [infos, versions] = await Promise.all([
    askJson<List<object, Info>>(who, `${api}/apps/${appId}/appInfos`, { token, query: { include: "appInfoLocalizations", limit: "2" } }),
    askJson<List<{ appStoreState?: string; appVersionState?: string }>>(who, `${api}/apps/${appId}/appStoreVersions`, { token, query: { limit: "10" } }),
  ]);
  const live = versions.data?.find((v) => v.attributes.appVersionState === "READY_FOR_DISTRIBUTION" || v.attributes.appStoreState === "READY_FOR_SALE") ?? versions.data?.[0];
  if (!live) return [];
  const texts = await askJson<List<Version>>(who, `${api}/appStoreVersions/${live.id}/appStoreVersionLocalizations`, { token, query: { limit: "50" } });
  return (texts.data ?? []).flatMap(({ attributes: { locale, keywords } }) => {
    const info = infos.included?.find((i) => i.attributes.locale === locale)?.attributes;
    return keywords ? [{ locale, keywords, name: info?.name ?? "", subtitle: info?.subtitle ?? "" }] : [];
  });
}

const readReviews = async (token: string, appId: string) =>
  ((await askJson<List<{ rating: number; createdDate: string }>>(who, `${api}/apps/${appId}/customerReviews`, { token, query: { sort: "-createdDate", limit: "200" } })).data ?? [])
    .map(({ attributes }) => ({ at: Date.parse(attributes.createdDate), rating: attributes.rating }));

export async function readApple(key: AppleKey, appId: string, last: string | null, now = Date.now()): Promise<{ data: AppleData; installs: DayCount[] }> {
  const token = appleToken(key, now);
  const installs = await readInstalls(token, key.vendor, appId, last, now);
  const [reviews, keywords] = await Promise.all([optional(readReviews(token, appId)), optional(readKeywords(token, appId))]);
  return { data: { reviews, keywords }, installs };
}

type Lookup = { trackId: number; trackName: string; averageUserRating?: number; userRatingCount?: number; trackViewUrl: string };

/** Apple's public listing. It needs no key, and covers the US store. */
export async function readListing(bundleId: string): Promise<(StoreListing & { appId: string }) | null> {
  const { results = [] } = await askJson<{ results?: Lookup[] }>("the App Store", "https://itunes.apple.com/lookup", { query: { bundleId, country: "us" } });
  const [app] = results;
  if (!app) return null;
  const ratings = app.userRatingCount ?? 0;
  return { appId: String(app.trackId), name: app.trackName, rating: ratings ? app.averageUserRating ?? null : null, ratings, url: app.trackViewUrl };
}
