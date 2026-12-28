import { dayLabel, plural, type Trend } from "@/lib/days";
import { addDays, daysBetween, type DayCount, type SitePages, type SiteStatus, type StoreListing } from "@/lib/search";
import type { StorePageRow } from "@/lib/store-page";
import { dayKey, formatDateTime, formatTime, localZone } from "@/lib/when";
import { downReason } from "@/server/search/rank";
import { botNames } from "@/server/search/read-page";

type Stat = { value: string | null; note: string; tone: Trend["tone"]; points?: number[] };
const unknown = (note: string): Stat => ({ value: null, note, tone: "flat" });
const sum = (days: DayCount[]) => days.reduce((total, d) => total + d.value, 0);
const show = (value: number) => Math.round(value).toLocaleString("en-US");

/** The last `count` days that have numbers, and whether that many exist. */
export function lastDays(days: DayCount[], count: number, back = 0) {
  const end = days.at(-1)?.day;
  if (!end) return { days: [], whole: false };
  const to = addDays(end, -back);
  const from = addDays(to, 1 - count);
  return { days: days.filter((d) => d.day >= from && d.day <= to), whole: days[0].day <= from };
}

/** Eight points, oldest first, from as many equal parts of the period. */
function spark(days: DayCount[]): number[] {
  const parts = Math.min(8, days.length);
  return Array.from({ length: parts }, (_, i) => sum(days.slice(Math.floor((i * days.length) / parts), Math.floor(((i + 1) * days.length) / parts))));
}

function countStat(all: DayCount[], count: number, inPercent: boolean): Stat {
  const now = lastDays(all, count);
  const before = lastDays(all, count, count);
  const value = sum(now.days);
  const base = { value: show(value), points: spark(now.days) };
  const than = `the ${count} days before`;
  if (!now.whole) return { ...base, note: `Since ${dayLabel(all[0].day)}`, tone: "flat" };
  if (!before.whole) return { ...base, note: "Nothing to compare yet", tone: "flat" };
  const change = value - sum(before.days);
  if (!change) return { ...base, note: `Same as ${than}`, tone: "flat" };
  const percent = inPercent && sum(before.days) >= 20;
  const size = percent ? `${Math.max(1, Math.round(Math.abs(change / sum(before.days)) * 100))}%` : show(Math.abs(change));
  return { ...base, note: `${change > 0 ? "+" : "−"}${size} vs ${than}`, tone: change > 0 ? "up" : "down" };
}

export function clickStat(connected: boolean, days: DayCount[], count: number): Stat {
  if (!connected) return unknown("Not connected");
  return days.length ? countStat(days, count, true) : unknown("Google has no clicks yet");
}

/** Adds the stores up only to the last day both have, so a late report never looks like a drop. */
export function addStores(stores: DayCount[][]): DayCount[] {
  const known = stores.filter((s) => s.length);
  if (!known.length) return [];
  const from = known.map((s) => s[0].day).sort().at(-1)!;
  const to = known.map((s) => s.at(-1)!.day).sort()[0];
  const maps = known.map((s) => new Map(s.map((d) => [d.day, d.value])));
  return daysBetween(from, to).map((day) => ({ day, value: maps.reduce((total, m) => total + (m.get(day) ?? 0), 0) }));
}

export function installStat(connected: boolean, stores: DayCount[][], count: number): Stat {
  if (!connected) return unknown("Not connected");
  const days = addStores(stores);
  return days.length ? countStat(days, count, false) : unknown("No reports from the stores yet");
}

export function ratingStat(listing: StoreListing | null, ratings: DayCount[], reviews: { at: number }[] | null, now: number, count: number): Stat {
  if (!listing) return unknown("Not in the App Store yet");
  if (listing.rating === null) return unknown("No ratings yet");
  const fresh = reviews?.filter((r) => now - r.at < count * 86_400_000).length;
  return { value: listing.rating.toFixed(1), note: `${plural(listing.ratings, "rating")}${fresh === undefined ? " in the US" : `, ${plural(fresh, "new review")}`}`, tone: "flat", points: lastDays(ratings, count).days.map((d) => d.value) };
}

export function siteStat(site: string | null, status: SiteStatus | null, deployedAt: number | null, now = 0): Stat {
  const zone = localZone();
  const when = (at: number) => (dayKey(at, zone) === dayKey(now, zone) ? `today ${formatTime(at, zone)}` : formatDateTime(at, zone));
  if (!site) return unknown("No website added");
  if (!status) return unknown("Checking");
  if (!status.up) return { value: "Down", note: downReason(status), tone: "down" };
  return { value: "Up", note: deployedAt ? `Last deployed ${when(deployedAt)}` : `Checked ${when(status.checkedAt)}`, tone: "flat" };
}

export type Check = { title: string; meta: string; state: "good" | "bad" | "unknown" };

/** What an AI crawler finds. Every row says what was seen, never what it might mean for mentions. */
export function siteChecks(site: SitePages): Check[] {
  const { blocked, pages, listed } = site;
  const readable = pages.filter((p) => p.readable).length;
  const answers = pages.filter((p) => p.answersFirst).length;
  const of = listed > pages.length ? `the first ${pages.length}` : String(pages.length);
  return [
    { title: blocked.length ? "Some AI crawlers are kept out" : "AI crawlers are allowed in", meta: (blocked.length ? blocked : botNames).join(", "), state: blocked.length ? "bad" : "good" },
    { title: "Pages load without JavaScript", meta: `${readable} of ${of}`, state: readable === pages.length ? "good" : "bad" },
    { title: "Pages that answer a question first", meta: `${answers} of ${of}`, state: answers === pages.length ? "good" : "bad" },
  ];
}

/** One amount a day, for the chart. */
export function clicksPerDay(days: DayCount[], count: number) {
  return lastDays(days, count).days.map((d) => ({ day: d.day, label: dayLabel(d.day), value: d.value }));
}

function listEnglish(rows: StorePageRow[], field: "nameState" | "descriptionState" | "screenshotsState", label: string, state: StorePageRow["nameState"] = "english") {
  const names = rows.filter((r) => r[field] === state).map((r) => r.label);
  return names.length ? `${label}: ${names.join(", ")}.` : null;
}

/** One short line above the store-page table saying what is still in English or unreadable. */
export function storePageSummary(rows: StorePageRow[]): string {
  const base = rows.find((r) => r.nameState === "base" || r.descriptionState === "base" || r.screenshotsState === "base");
  if (!base) return "Couldn't read the English store page, so other languages can't be compared yet.";
  const others = rows.filter((r) => r.language !== base.language);
  if (!others.length) return "Only English is set for this product.";
  if (others.every((r) => r.nameState === "unknown" && r.descriptionState === "unknown" && r.screenshotsState === "unknown")) {
    return "Couldn't read the other store pages yet.";
  }
  const allShotsEnglish = others.every((r) => r.screenshotsState === "english");
  const parts: string[] = [];
  if (allShotsEnglish) {
    parts.push(base.screenshotCount ? `All ${base.screenshotCount} screenshots are still in English on every other language.` : "Screenshots are still in English on every other language.");
  }
  const names = listEnglish(others, "nameState", "Name still in English");
  const descs = listEnglish(others, "descriptionState", "Description still in English");
  const shots = allShotsEnglish ? null : listEnglish(others, "screenshotsState", "Screenshots still in English");
  const someShots = listEnglish(others, "screenshotsState", "Some screenshots still in English", "some-english");
  for (const part of [names, descs, shots, someShots]) if (part) parts.push(part);
  if (!parts.length && others.some((r) => r.nameState === "unknown" || r.descriptionState === "unknown" || r.screenshotsState === "unknown")) {
    return "Some store pages couldn't be read yet.";
  }
  return parts.length ? parts.join(" ") : "Every language has its own name, description and screenshots.";
}
