import { expect, test } from "bun:test";
import { dayTitle, formatAgo, formatDateTime, formatTime, formatWhen, fromInputTime, isDayKey, toInputTime, weekOf, weekTitle } from "@/lib/when";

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

test("weeks start on Monday", () => {
  expect(weekTitle(weekOf("2026-12-20"))).toBe("December 14 – 20");
  expect(weekTitle(weekOf("2026-12-31"))).toBe("December 28 – January 3");
  expect(isDayKey("2026-02-31")).toBe(false);
});

test("date input round trip", () => {
  expect(toInputTime(at("2026-12-17T09:05"), zone)).toBe("2026-12-17T09:05");
  expect(fromInputTime("2026-12-17T09:05", zone)).toBe(at("2026-12-17T09:05"));
  expect(fromInputTime("", zone)).toBeNull();
});
