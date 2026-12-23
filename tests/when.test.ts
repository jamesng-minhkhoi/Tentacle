import { expect, test } from "bun:test";
import { addMonths, dayTitle, formatAgo, formatDateTime, formatDay, formatTime, formatWhen, fromInputTime, isDayKey, isMonthKey, monthDays, monthName, monthTitle, toInputTime } from "@/lib/when";

const zone = "Asia/Ho_Chi_Minh";
const now = Date.parse("2026-12-17T08:00:00+07:00");
const at = (value: string) => Date.parse(`${value}+07:00`);

test("times and days follow the channel's timezone", () => {
  expect(formatTime(at("2026-12-17T09:00"), zone)).toBe("9:00");
  expect(formatWhen(at("2026-12-17T09:00"), now, zone)).toBe("today at 9:00");
  expect(formatWhen(at("2026-12-18T00:05"), now, zone)).toBe("tomorrow at 0:05");
  expect(formatWhen(at("2026-12-19T18:30"), now, zone)).toBe("Dec 19 at 18:30");
  expect(formatDateTime(at("2026-12-16T09:00"), zone)).toBe("Dec 16, 9:00");
  expect(dayTitle("2026-12-18", now, zone)).toEqual({ name: "Tomorrow", date: "December 18" });
});

test("ago", () => {
  expect(formatAgo(now - 20_000, now, zone)).toBe("just now");
  expect(formatAgo(now - 2 * 3_600_000, now, zone)).toBe("2h ago");
  expect(formatAgo(at("2026-12-16T23:59"), now, zone)).toBe("yesterday");
  expect(formatAgo(at("2026-12-15T10:00"), now, zone)).toBe("Dec 15");
});

test("a month is whole weeks from Monday", () => {
  const december = monthDays("2026-12");
  expect([december[0], december.at(-1), december.length]).toEqual(["2026-11-30", "2027-01-03", 35]);
  expect(monthDays("2027-02")).toHaveLength(28);
  expect([addMonths("2026-12", 1), addMonths("2026-01", -1)]).toEqual(["2027-01", "2025-12"]);
  expect([monthTitle("2026-12"), monthName("2026-11"), formatDay("2026-12-14")]).toEqual(["December 2026", "November", "Monday, December 14"]);
  expect([isMonthKey("2026-13"), isMonthKey("2026-12"), isDayKey("2026-02-31")]).toEqual([false, true, false]);
});

test("date input round trip", () => {
  expect(toInputTime(at("2026-12-17T09:05"), zone)).toBe("2026-12-17T09:05");
  expect(fromInputTime("2026-12-17T09:05", zone)).toBe(at("2026-12-17T09:05"));
  expect(fromInputTime("", zone)).toBeNull();
});
