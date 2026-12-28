import type { ChannelName } from "./channels";
import { appliesTo } from "./composer";
import { inLanguage } from "./languages";
import { fromWallTime } from "./slots";
import type { MemoryItem, PostingHours } from "./types";
import { formatTime, wallTime } from "./when";

const minute = 60_000;
const day = 86_400_000;
const hhmm = /^([01]\d|2[0-3]):([0-5]\d)$/;

export const validTimeZone = (zone: string): boolean => {
  try { new Intl.DateTimeFormat("en-US", { timeZone: zone }); return true; } catch { return false; }
};

export function checkPostingHours(value: unknown): PostingHours | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const from = typeof raw.from === "string" ? raw.from.trim() : "";
  const to = typeof raw.to === "string" ? raw.to.trim() : "";
  if (!hhmm.test(from) || !hhmm.test(to) || from === to) return null;
  const zone = raw.zone === null || raw.zone === undefined || raw.zone === "" ? null : typeof raw.zone === "string" ? raw.zone.trim() : null;
  if (zone !== null && !validTimeZone(zone)) return null;
  return { from, to, zone };
}

const toMinutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

/** True when `at` falls inside [from, to) in the rule's zone (or `fallbackZone` when null). Handles overnight windows. */
export function inPostingHours(at: number, hours: PostingHours, fallbackZone: string): boolean {
  const wall = new Date(wallTime(at, hours.zone ?? fallbackZone));
  const now = wall.getUTCHours() * 60 + wall.getUTCMinutes();
  const [start, end] = [toMinutes(hours.from), toMinutes(hours.to)];
  return start < end ? now >= start && now < end : now >= start || now < end;
}

/** Most specific matching rule with hours wins: language first, then format, then newest. */
export function pickHoursRule(items: MemoryItem[], channel: ChannelName | null, formatId?: string, language?: string): MemoryItem | null {
  const matches = items.filter((m) =>
    m.part === "rule" && m.hours && (!m.channel || m.channel === channel)
    && (!language || inLanguage(m.languages, language)) && appliesTo(m, formatId),
  );
  if (!matches.length) return null;
  const score = (m: MemoryItem) => (language && m.languages?.length ? 2 : 0) + (formatId && m.scope?.length ? 1 : 0);
  return matches.sort((a, b) => score(b) - score(a) || b.createdAt - a.createdAt)[0];
}

/** One time a day, 30 minutes into the window in `zone`. */
export function dailyWindowSlots(fromMs: number, days: number, hours: PostingHours, zone: string): number[] {
  const target = (toMinutes(hours.from) + 30) % 1440;
  const firstWallDay = Math.floor(wallTime(fromMs, zone) / day) * day;
  const out: number[] = [];
  for (let i = 0; i <= days; i++) {
    const at = fromWallTime(firstWallDay + i * day + target * minute, zone);
    if (at >= fromMs) out.push(at);
  }
  return out;
}

/** "America/New_York" → "New York" */
export const zoneCity = (zone: string) => (zone.split("/").pop() ?? zone).replace(/_/g, " ");

function shortHour(time: string) {
  const [h, m] = time.split(":").map(Number);
  const hour12 = h % 12 || 12;
  const suffix = h < 12 ? "am" : "pm";
  return { text: m ? `${hour12}:${String(m).padStart(2, "0")}` : String(hour12), suffix };
}

/** "6 to 9 pm, reader's time" or "18:00 to 21:00, New York time". */
export function hoursLabel(hours: PostingHours): string {
  const from = shortHour(hours.from);
  const to = shortHour(hours.to);
  const range = from.suffix === to.suffix ? `${from.text} to ${to.text} ${to.suffix}` : `${from.text} ${from.suffix} to ${to.text} ${to.suffix}`;
  return `${range}, ${hours.zone ? `${zoneCity(hours.zone)} time` : "reader’s time"}`;
}

/** "6:30 for you, 18:30 in New York", or just "18:30" when both clocks show the same time. */
export function dualTimeLabel(at: number, ownerZone: string, otherZone: string): string {
  const mine = formatTime(at, ownerZone);
  const theirs = formatTime(at, otherZone);
  return mine === theirs ? mine : `${mine} for you, ${theirs} in ${zoneCity(otherZone)}`;
}
