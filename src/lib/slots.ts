import type { Channel, PostingSlot } from "./types";

const minute = 60_000;
const day = 86_400_000;
const days: PostingSlot["day"][] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

function offsetAt(at: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(at);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute")) - Math.floor(at / minute) * minute;
}

/** The moment a wall clock shows this time in a timezone. `wall` is that wall time written as if it were UTC. */
export function fromWallTime(wall: number, timeZone: string) {
  const guess = wall - offsetAt(wall, timeZone);
  return wall - offsetAt(guess, timeZone);
}

/** Every time this channel is set to post between two moments, in order. Paused days have none. */
export function channelSlots(channel: Pick<Channel, "schedule" | "timezone">, from: number, to: number): number[] {
  const found = new Set<number>();
  const firstDay = Math.floor((from + offsetAt(from, channel.timezone)) / day) * day;
  for (let wallDay = firstDay; wallDay <= to + day; wallDay += day) {
    const plan = channel.schedule.find((s) => s.day === days[new Date(wallDay).getUTCDay()]);
    if (!plan || plan.paused) continue;
    for (const time of plan.times) {
      const [h, m] = time.split(":").map(Number);
      const at = fromWallTime(wallDay + (h * 60 + m) * minute, channel.timezone);
      if (at >= from && at <= to) found.add(at);
    }
  }
  return [...found].sort((a, b) => a - b);
}

/** Slots with no post in the same minute. */
export function freeSlots(slots: number[], taken: (number | null)[]) {
  const busy = new Set(taken.map((t) => t !== null && Math.floor(t / minute)));
  return slots.filter((s) => !busy.has(Math.floor(s / minute)));
}
