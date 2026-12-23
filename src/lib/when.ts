/** One place for every date the user reads. Times are 24-hour, in the channel's timezone. */
import { fromWallTime } from "./slots";

const day = 86_400_000;
const zones = new Map<string, Intl.DateTimeFormat>();

export const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

function clock(timeZone: string) {
  let format = zones.get(timeZone);
  if (!format) {
    const options = { hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" } as const;
    try { format = new Intl.DateTimeFormat("en-US", { ...options, timeZone }); } catch { format = new Intl.DateTimeFormat("en-US", options); }
    zones.set(timeZone, format);
  }
  return format;
}

/** The wall clock at that moment, written as if it were UTC. */
export function wallTime(at: number, timeZone: string) {
  const parts = clock(timeZone).formatToParts(at);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
}

const show = (wall: number, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(wall);
const monthDay = (wall: number, month: "long" | "short" = "short") => show(wall, { month, day: "numeric" });
const wallOf = (dayKey: string) => Date.parse(`${dayKey}T00:00:00Z`);

/** "2026-12-17": which calendar day a moment falls on. */
export const dayKey = (at: number, timeZone: string) => new Date(wallTime(at, timeZone)).toISOString().slice(0, 10);
export const isDayKey = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(wallOf(value)) && addDays(value, 0) === value;
export const addDays = (key: string, days: number) => new Date(wallOf(key) + days * day).toISOString().slice(0, 10);

const startOfWeek = (key: string) => addDays(key, -((new Date(wallOf(key)).getUTCDay() + 6) % 7));

/** "2026-12" */
export const isMonthKey = (value: string) => /^\d{4}-\d{2}$/.test(value) && isDayKey(`${value}-01`);
export function addMonths(month: string, count: number) {
  const first = new Date(wallOf(`${month}-01`));
  return new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + count, 1)).toISOString().slice(0, 7);
}

/** The days of that month, filled up to whole weeks from Monday to Sunday. */
export function monthDays(month: string) {
  const end = `${addMonths(month, 1)}-01`;
  const days: string[] = [];
  for (let key = startOfWeek(`${month}-01`); key < end || days.length % 7; key = addDays(key, 1)) days.push(key);
  return days;
}

/** "9:00", "18:30" */
export function formatTime(at: number, timeZone: string) {
  const wall = new Date(wallTime(at, timeZone));
  return `${wall.getUTCHours()}:${String(wall.getUTCMinutes()).padStart(2, "0")}`;
}

/** "Dec 16, 9:00" */
export const formatDateTime = (at: number, timeZone: string) => `${monthDay(wallTime(at, timeZone))}, ${formatTime(at, timeZone)}`;

const daysBetween = (from: string, to: string) => Math.round((wallOf(to) - wallOf(from)) / day);

/** "today at 9:00", "tomorrow at 9:00", "Dec 19 at 9:00" */
export function formatWhen(at: number, now: number, timeZone: string) {
  const away = daysBetween(dayKey(now, timeZone), dayKey(at, timeZone));
  const names: Record<number, string> = { [-1]: "yesterday", 0: "today", 1: "tomorrow" };
  return `${names[away] ?? monthDay(wallTime(at, timeZone))} at ${formatTime(at, timeZone)}`;
}

/** Heading of a day in a list: "Today" + "December 17". */
export function dayTitle(key: string, now: number, timeZone: string) {
  const names: Record<number, string> = { [-1]: "Yesterday", 0: "Today", 1: "Tomorrow" };
  const wall = wallOf(key);
  return { name: names[daysBetween(dayKey(now, timeZone), key)] ?? show(wall, { weekday: "long" }), date: monthDay(wall, "long") };
}

export const weekday = (key: string) => show(wallOf(key), { weekday: "short" });
export const dayNumber = (key: string) => new Date(wallOf(key)).getUTCDate();

/** "December 17", "Monday, December 14" */
export const formatDate = (key: string) => monthDay(wallOf(key), "long");
export const formatDay = (key: string) => show(wallOf(key), { weekday: "long", month: "long", day: "numeric" });

/** "December", "December 2026" */
export const monthName = (month: string) => show(wallOf(`${month}-01`), { month: "long" });
export const monthTitle = (month: string) => show(wallOf(`${month}-01`), { month: "long", year: "numeric" });

/** "just now", "5m ago", "2h ago", "yesterday", "Dec 15" */
export function formatAgo(at: number, now: number, timeZone: string) {
  const away = daysBetween(dayKey(at, timeZone), dayKey(now, timeZone));
  if (away === 1) return "yesterday";
  if (away > 1) return monthDay(wallTime(at, timeZone));
  const minutes = Math.floor((now - at) / 60_000);
  if (minutes < 1) return "just now";
  return minutes < 60 ? `${minutes}m ago` : `${Math.floor(minutes / 60)}h ago`;
}

/** Value of a date and time input, both ways. */
export const toInputTime = (at: number, timeZone: string) => new Date(wallTime(at, timeZone)).toISOString().slice(0, 16);
export function fromInputTime(value: string, timeZone: string) {
  const wall = Date.parse(`${value.slice(0, 16)}Z`);
  return Number.isNaN(wall) ? null : fromWallTime(wall, timeZone);
}
