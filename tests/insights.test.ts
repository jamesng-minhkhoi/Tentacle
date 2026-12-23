import { describe, expect, test } from "bun:test";
import {
  bestTimes, compact, countIn, countTrend, dayKey, dayKeys, enoughPosts, formatAdvice, full, percentTrend, rankFormats, series, sumDays, timeAdvice, toPieces, viewsByDay, viewsByService, viewsIn,
} from "@/features/socials/insights";
import type { Post } from "@/lib/types";

const now = new Date(2026, 11, 23, 12).getTime();
const day = 86_400_000;
let n = 0;
const post = (over: Partial<Post> = {}): Post => ({
  id: `p${++n}`, groupId: `g${n}`, productId: "x", channelId: "c", title: "", caption: "words", media: [], more: [], joined: false, formatName: "Question", state: "published",
  bufferPostId: null, dueAt: null, sentAt: now - day, error: null, url: null, metrics: {}, metricsAt: null, createdAt: now, ...over,
});

describe("numbers", () => {
  test("are short and readable", () => {
    expect([compact(0), compact(999), compact(1000), compact(41_300), compact(999_999), compact(1_250_000)]).toEqual(["0", "999", "1K", "41.3K", "1M", "1.3M"]);
    expect([full(4590), full(48_200)]).toEqual(["4,590", "48.2K"]);
  });
  test("day keys end today and never repeat", () => {
    const keys = dayKeys(now, 400);
    expect(keys.at(-1)).toBe("2026-12-23");
    expect(new Set(keys).size).toBe(400);
    expect(dayKeys(now, 7, 7).at(-1)).toBe("2026-12-16");
  });
});

describe("views per day", () => {
  test("first reading lands on the day it was sent, later ones on their own day", () => {
    const p = post({ sentAt: now - 5 * day, metrics: { views: 160 }, metricsAt: now });
    const days = viewsByDay([p], [
      { postId: p.id, day: dayKey(now - 3 * day), views: 100 }, { postId: p.id, day: dayKey(now - 2 * day), views: 90 }, { postId: p.id, day: dayKey(now - day), views: 150 },
    ], now);
    expect([...days]).toEqual([[dayKey(now - 5 * day), 100], [dayKey(now - day), 50], [dayKey(now), 10]]);
    expect(sumDays(days, dayKeys(now, 30))).toBe(160);
  });
  test("a reading dated tomorrow in UTC counts today", () => {
    const p = post({ sentAt: now, metrics: {} });
    expect([...viewsByDay([p], [{ postId: p.id, day: dayKey(now), views: 5 }, { postId: p.id, day: dayKey(now + day), views: 9 }], now)]).toEqual([[dayKey(now), 9]]);
  });
  test("unknown is not zero", () => {
    const unknown = post();
    const zero = post({ metrics: { views: 0 }, metricsAt: now });
    const week = dayKeys(now, 7);
    expect(viewsIn([], new Map(), week)).toBeNull();
    expect(viewsIn([unknown], new Map(), week)).toBeNull();
    expect(viewsIn([unknown, zero], new Map(), week)).toBeNull();
    expect(viewsIn([zero], new Map(), week)).toBe(0);
  });
});

test("a post on two channels counts once", () => {
  const pieces = toPieces([post({ groupId: "a", metrics: { views: 10 } }), post({ groupId: "a", metrics: { views: 5 } }), post({ groupId: "b" }), post({ sentAt: null })]);
  expect(pieces.map((p) => p.views)).toEqual([15, null]);
  expect(countIn(pieces, dayKeys(now, 7))).toBe(2);
  expect(series(now, 2, 7, (keys) => countIn(pieces, keys))).toEqual([0, 2]);
});

test("trends say what changed", () => {
  expect(percentTrend(138, 100, "last week")).toEqual({ text: "+38% vs last week", tone: "up" });
  expect(percentTrend(50, 100, "last week")).toEqual({ text: "−50% vs last week", tone: "down" });
  expect(percentTrend(null, 100, "last week").tone).toBe("flat");
  expect(percentTrend(5, 0, "last week").text).not.toContain("%");
  expect(countTrend(2, 5, "last week")).toEqual({ text: "3 fewer than last week", tone: "down" });
});

describe("claims need enough posts", () => {
  const many = (count: number, formatName: string, views: number, sentAt = now) => Array.from({ length: count }, () => post({ formatName, metrics: { views }, sentAt }));
  test("formats", () => {
    const early = rankFormats(toPieces([...many(1, "Lucky", 9000), ...many(enoughPosts, "Steady", 100)]));
    expect(early.map((f) => f.name)).toEqual(["Steady", "Lucky"]);
    expect(formatAdvice(early)).toContain("Too early");
    expect(formatAdvice(rankFormats(toPieces([...many(5, "A", 10), ...many(5, "B", 20)])))).toContain("B is ahead");
    expect(formatAdvice(rankFormats(toPieces([...many(5, "A", 1), ...many(5, "B", 2), ...many(5, "C", 3)])))).toContain("top two");
  });
  test("times use the channel's timezone", () => {
    const thursday = Date.UTC(2026, 11, 17, 2, 30);
    const cells = bestTimes([...many(4, "A", 10, thursday), post({ sentAt: thursday })], () => "Asia/Ho_Chi_Minh");
    expect(cells[1][3]).toEqual({ average: 10, posts: 4 });
    expect(timeAdvice(cells)).toContain("Too early");
    const more = bestTimes([...many(5, "A", 10, thursday), ...many(5, "A", 90, thursday + day)], () => "Asia/Ho_Chi_Minh");
    expect(timeAdvice(more)).toContain("Friday 8 to 11am does best");
  });
});

test("channels are ranked, unknown last", () => {
  const rows = viewsByService([post({ channelId: "x" }), post({ channelId: "t", metrics: { views: 7 }, metricsAt: now })], [], dayKeys(now, 7), now, (id) => id);
  expect(rows).toEqual([{ service: "t", views: 7 }, { service: "x", views: null }]);
});

test("the views line stops before days whose views aren't known yet", async () => {
  const { settledDays } = await import("../src/features/socials/insights");
  const now = new Date(2026, 11, 23, 12).getTime();
  const waiting = { sentAt: new Date(2026, 11, 22, 9).getTime(), metrics: {} } as never;
  const keys = ["2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23"];
  expect(settledDays([waiting], new Map([["2026-12-20", 5]]), keys, now)).toEqual(["2026-12-20", "2026-12-21"]);
});
