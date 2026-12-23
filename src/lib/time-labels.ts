import { addDays, dayKey, dayTitle, formatDate, formatTime, wallTime } from "./when";

const hourOf = (at: number, zone: string) => new Date(wallTime(at, zone)).getUTCHours();
/** 18:00 to 21:00: when Threads posts did best in the studies behind the formats. */
export const isEvening = (at: number, zone: string) => hourOf(at, zone) >= 18 && hourOf(at, zone) < 21;

/** "Tomorrow, 9:00", "Saturday, 18:30". A day a week away or more also says its date. */
export function slotName(at: number, now: number, zone: string) {
  const key = dayKey(at, zone);
  const far = key > addDays(dayKey(now, zone), 6);
  return `${dayTitle(key, now, zone).name}${far ? `, ${formatDate(key)}` : ""}, ${formatTime(at, zone)}`;
}

/** "tomorrow evening", "Saturday morning", "this afternoon". */
export function slotPart(at: number, now: number, zone: string) {
  const { name } = dayTitle(dayKey(at, zone), now, zone);
  const hour = hourOf(at, zone);
  const part = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  return `${name === "Today" ? "this" : name === "Tomorrow" ? "tomorrow" : name} ${part}`;
}
