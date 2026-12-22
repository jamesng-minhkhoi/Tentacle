import type { MediaItem, Post } from "@/lib/types";
import type { Snapshot } from "@/server/activity";

export type Trend = { text: string; tone: "up" | "down" | "flat" };
export type Point = { label: string; value: number };
export type Ranked = { name: string; average: number; posts: number; media?: MediaItem; caption: string };
export type TimeCell = { average: number | null; posts: number };
/** One thing I wrote, counted once even when it went to several channels. */
export type Piece = { id: string; title: string; caption: string; media: MediaItem[]; formatName: string | null; sentAt: number; views: number | null; url: string | null };

/** Below this, an average is luck and the screen must not call it a pattern. */
export const enoughPosts = 5;

const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const dayKey = (at: number) => keyOf(new Date(at));

/** `count` day keys, oldest first, ending `back` days before `now`. Steps by calendar day, so clock changes are safe. */
export function dayKeys(now: number, count: number, back = 0): string[] {
  const end = new Date(now);
  return Array.from({ length: count }, (_, i) => keyOf(new Date(end.getFullYear(), end.getMonth(), end.getDate() - back - (count - 1 - i))));
}

export function dayLabel(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

const trimmed = (n: number) => n.toFixed(1).replace(/\.0$/, "");

/** 41300 becomes 41.3K. */
export function compact(n: number) {
  if (n >= 999_950) return `${trimmed(n / 1_000_000)}M`;
  return n >= 1000 ? `${trimmed(n / 1000)}K` : String(Math.round(n));
}

export const full = (n: number) => (n >= 10_000 ? compact(n) : Math.round(n).toLocaleString("en-US"));
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * Views gained per day. The first number known for a post counts on the day it went out,
 * because Tentacle may only have seen it days later.
 */
export function viewsByDay(posts: Post[], snapshots: Snapshot[], now: number): Map<string, number> {
  const today = dayKey(now);
  const seen = Map.groupBy(snapshots, (s) => s.postId);
  const days = new Map<string, number>();
  for (const post of posts) {
    const readings = (seen.get(post.id) ?? []).map(({ day, views }) => ({ day, views }));
    if (post.metrics.views !== undefined) readings.push({ day: dayKey(post.metricsAt ?? now), views: post.metrics.views });
    readings.sort((a, b) => a.day.localeCompare(b.day) || a.views - b.views);
    let best = 0;
    for (const [i, reading] of readings.entries()) {
      const gained = reading.views - best;
      if (gained <= 0) continue;
      const day = i === 0 && post.sentAt ? dayKey(post.sentAt) : reading.day;
      const shown = day > today ? today : day;
      days.set(shown, (days.get(shown) ?? 0) + gained);
      best = reading.views;
    }
  }
  return days;
}

/** Drops the last days whose views can't be known yet, so the line never dives to an invented zero. */
export function settledDays(posts: Post[], days: Map<string, number>, keys: string[], now: number): string[] {
  const waiting = new Set(posts.filter((p) => p.sentAt !== null && p.metrics.views === undefined).map((p) => dayKey(p.sentAt ?? 0)));
  let end = keys.length;
  while (end > 1 && !days.has(keys[end - 1]) && (keys[end - 1] === dayKey(now) || waiting.has(keys[end - 1]))) end--;
  return keys.slice(0, end);
}

export const sumDays = (days: Map<string, number>, keys: string[]) => keys.reduce((sum, key) => sum + (days.get(key) ?? 0), 0);

const viewsOf = (posts: Post[]) => {
  const known = posts.flatMap((p) => p.metrics.views ?? []);
  return known.length ? known.reduce((a, b) => a + b, 0) : null;
};

export function toPieces(posts: Post[]): Piece[] {
  return [...Map.groupBy(posts.filter((p) => p.sentAt !== null), (p) => p.groupId).entries()].map(([id, group]) => ({
    id, title: group[0].title, caption: group[0].caption, media: group[0].media, formatName: group[0].formatName,
    sentAt: Math.min(...group.map((p) => p.sentAt ?? 0)), views: viewsOf(group), url: group.find((p) => p.url)?.url ?? null,
  }));
}

const sentIn = (pieces: Piece[], keys: string[]) => {
  const wanted = new Set(keys);
  return pieces.filter((p) => wanted.has(dayKey(p.sentAt)));
};

export const countIn = (pieces: Piece[], keys: string[]) => sentIn(pieces, keys).length;

/** Null when Buffer has not reported views for anything in the period: unknown is not zero. */
export function viewsIn(posts: Post[], days: Map<string, number>, keys: string[]): number | null {
  const total = sumDays(days, keys);
  if (total > 0) return total;
  const known = posts.some((p) => p.metrics.views !== undefined);
  const waiting = sentIn(toPieces(posts), keys).some((p) => p.views === null);
  return known && !waiting ? 0 : null;
}

export function averageViews(pieces: Piece[], keys: string[]): number | null {
  const known = sentIn(pieces, keys).flatMap((p) => p.views ?? []);
  return known.length ? known.reduce((a, b) => a + b, 0) / known.length : null;
}

/** Values for `count` periods of `size` days, oldest first. */
export const series = (now: number, count: number, size: number, value: (keys: string[]) => number) =>
  Array.from({ length: count }, (_, i) => value(dayKeys(now, size, (count - 1 - i) * size)));

export function percentTrend(current: number | null, before: number | null, than: string): Trend {
  if (current === null) return { text: "No numbers from Buffer yet", tone: "flat" };
  if (!before) return { text: `Nothing to compare ${than}`, tone: "flat" };
  const change = Math.round(((current - before) / before) * 100);
  if (change === 0) return { text: `Same as ${than}`, tone: "flat" };
  return { text: `${change > 0 ? "+" : "−"}${Math.abs(change)}% vs ${than}`, tone: change > 0 ? "up" : "down" };
}

export function countTrend(current: number, before: number, than: string): Trend {
  if (current === before) return { text: `Same as ${than}`, tone: "flat" };
  return current > before
    ? { text: `${current - before} more than ${than}`, tone: "up" }
    : { text: `${before - current} fewer than ${than}`, tone: "down" };
}

/** Formats with enough posts come first, so one lucky post can't top the list. */
export function rankFormats(pieces: Piece[]): Ranked[] {
  const known = pieces.filter((p): p is Piece & { views: number; formatName: string } => p.views !== null && p.formatName !== null);
  return [...Map.groupBy(known, (p) => p.formatName).entries()].map(([name, group]) => {
    const top = group.reduce((a, b) => (b.views > a.views ? b : a));
    return { name, average: group.reduce((sum, p) => sum + p.views, 0) / group.length, posts: group.length, media: top.media[0], caption: top.caption };
  }).sort((a, b) => Number(b.posts >= enoughPosts) - Number(a.posts >= enoughPosts) || b.average - a.average);
}

/** What the numbers allow us to say about formats, and nothing more. */
export function formatAdvice(ranked: Ranked[]): string {
  const proven = ranked.filter((f) => f.posts >= enoughPosts);
  if (proven.length < 2) return `Average views per post. Too early to tell, needs ${enoughPosts} posts per format`;
  return proven.length > 2 ? "Average views per post. Make more of the top two" : `Average views per post. ${proven[0].name} is ahead`;
}

export const timeRows = [
  { label: "7am", from: 0, range: "before 8am" }, { label: "9am", from: 8, range: "8 to 11am" }, { label: "12pm", from: 11, range: "11am to 2pm" },
  { label: "3pm", from: 14, range: "2 to 6pm" }, { label: "7pm", from: 18, range: "after 6pm" },
];
export const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function localTime(at: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "long", hour: "numeric", hourCycle: "h23" }).formatToParts(at);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return { day: weekdays.indexOf(part("weekday")), hour: Number(part("hour")) };
}

/** Rows follow `timeRows`, columns follow `weekdays`, in each channel's own timezone. */
export function bestTimes(posts: Post[], zoneOf: (channelId: string) => string): TimeCell[][] {
  const totals = timeRows.map(() => weekdays.map(() => ({ views: 0, posts: 0 })));
  for (const post of posts) {
    if (post.sentAt === null || post.metrics.views === undefined) continue;
    const { day, hour } = localTime(post.sentAt, zoneOf(post.channelId));
    const cell = totals[timeRows.findLastIndex((r) => hour >= r.from)][day];
    cell.views += post.metrics.views;
    cell.posts += 1;
  }
  return totals.map((row) => row.map((c) => ({ average: c.posts ? c.views / c.posts : null, posts: c.posts })));
}

export function timeAdvice(cells: TimeCell[][]): string {
  const proven = cells.flatMap((row, r) => row.flatMap((c, d) => (c.average !== null && c.posts >= enoughPosts ? [{ average: c.average, r, d }] : [])));
  if (proven.length < 2) return `Average views by day and hour. Too early to tell, needs ${enoughPosts} posts per time`;
  const top = proven.reduce((a, b) => (b.average > a.average ? b : a));
  return `Average views by day and hour. ${weekdays[top.d]} ${timeRows[top.r].range} does best`;
}

/** Views gained per channel service over a period, most first. */
export function viewsByService(posts: Post[], snapshots: Snapshot[], keys: string[], now: number, serviceOf: (channelId: string) => string) {
  return [...Map.groupBy(posts, (p) => serviceOf(p.channelId)).entries()]
    .map(([service, group]) => ({ service, views: viewsIn(group, viewsByDay(group, snapshots, now), keys) }))
    .sort((a, b) => (b.views ?? -1) - (a.views ?? -1));
}

export const topPieces = (pieces: Piece[], count: number) =>
  pieces.filter((p) => p.views !== null && p.views > 0).sort((a, b) => (b.views ?? 0) - (a.views ?? 0)).slice(0, count);
