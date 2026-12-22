import { afterAll, beforeEach, expect, mock, test } from "bun:test";
import { averageStat, churnStat, monthSteps, mrrPerWeek, mrrStat, newPaying, payingStat } from "@/features/revenue/summary";
import { spreadLabels } from "@/components/shared/chart-scale";
import { money, utcMonth, type RevenueData } from "@/lib/revenue";
import { startFakeRevenueCat } from "./fake-revenuecat";

mock.module("server-only", () => ({}));
const { chartRows, findProject, readRevenue } = await import("@/server/revenuecat");
const objects = startFakeRevenueCat();
const lists = startFakeRevenueCat(0, "lists");
const before = process.env.TENTACLE_FAKE_REVENUECAT_URL;
beforeEach(() => { objects.state.trouble = "none"; process.env.TENTACLE_FAKE_REVENUECAT_URL = objects.url; });
afterAll(() => { objects.stop(); lists.stop(); if (before === undefined) delete process.env.TENTACLE_FAKE_REVENUECAT_URL; else process.env.TENTACLE_FAKE_REVENUECAT_URL = before; });
const read = (now = Date.now()) => readRevenue("sk_test_key", { id: "proj1", name: "Sample app" }, now);

test("both of RevenueCat's row shapes give the same numbers, and it only ever reads", async () => {
  const now = Date.now();
  const one = await read(now);
  process.env.TENTACLE_FAKE_REVENUECAT_URL = lists.url;
  expect(await read(now)).toEqual(one);
  expect(one).toMatchObject({ mrr: 1320, paying: 73, plans: [{ name: "pro_monthly", value: 987 }, { name: "starter_monthly", value: 333 }] });
  expect([...objects.state.methods]).toEqual(["GET"]);
  expect(objects.state.paths.every((p) => !p.includes("sk_"))).toBe(true);
});

test("a number RevenueCat can't give is unknown; a bad key or strange answer stops the read", async () => {
  objects.state.trouble = "no-plans";
  expect((await read()).plans).toBeNull();
  for (const [trouble, kind] of [["unauthorized", "rejected"], ["no-permission", "permission"], ["busy", "busy"], ["strange", "unreadable"]] as const) {
    objects.state.trouble = trouble;
    expect(await read().then(() => "read", (e) => e.kind)).toBe(kind);
  }
  expect(() => chartRows({ values: [[0]] })).toThrow();
});

test("a key that opens several projects is refused", async () => {
  expect(await findProject("sk_test_key")).toEqual({ id: "proj1", name: "Sample app" });
  objects.state.trouble = "two-projects";
  expect(findProject("sk_test_key")).rejects.toThrow("one RevenueCat project");
});

const now = Date.UTC(2026, 11, 23, 12);
const data = (part: Partial<RevenueData> = {}): RevenueData => ({
  project: "App", fetchedAt: now, mrr: 1320, paying: 73, mrrDays: [{ day: "2026-11-01", value: 1000 }, { day: "2026-12-01", value: 1178 }], payingDays: [{ day: "2026-11-01", value: 64 }],
  newPaying: [{ day: "2026-12-22", value: 3 }, { day: "2026-12-01", value: 5 }], plans: [],
  months: [{ month: "2026-12", new: 196, returning: 0, upgrades: 38, churned: 92, downgrades: 0 }], churn: [{ month: "2026-10", rate: 5.7 }, { month: "2026-11", rate: 6.8 }, { month: "2026-12", rate: 1 }], ...part,
});

test("stats compare with a month ago and never invent a zero", () => {
  expect(mrrStat([data()], now)).toMatchObject({ value: "$1,320", note: "+32% vs last month", tone: "up" });
  expect(mrrStat([data(), data({ mrr: 680 })], now).value).toBe("$2,000");
  expect(mrrStat([], now)).toMatchObject({ value: null, note: "Not connected" });
  expect(mrrStat([data({ mrrDays: [] })], now).note).toBe("Nothing to compare last month");
  expect(payingStat(data(), now)).toMatchObject({ value: "73", note: "+9 vs last month" });
  expect(payingStat(data({ paying: null }), now).value).toBeNull();
  expect(averageStat(data(), now).value).toBe("$18.08");
  expect(averageStat(data({ paying: 0 }), now)).toMatchObject({ value: null, note: "No paying users yet" });
  expect(newPaying(data(), now, 7)).toBe(3);
  expect(newPaying(null, now, 7)).toBeNull();
});

test("churn is the last whole month, and more churn is bad", () => {
  expect(churnStat(data(), now)).toMatchObject({ label: "Churn, Nov", value: "6.8%", note: "+1.1 pts, getting worse", tone: "down" });
  expect(churnStat(data({ churn: null }), now).value).toBeNull();
});

test("the month's steps always add up to today", () => {
  const steps = monthSteps(data(), now, 0)!;
  expect(steps.map((s) => `${s.label} ${s.text}`)).toEqual(["Start of month $1,178", "New customers +$196", "Upgrades +$38", "Churned −$92", "Today $1,320"]);
  const other = monthSteps(data({ mrr: 1300 }), now, 0)!;
  expect(other.at(-2)).toMatchObject({ label: "Other changes", text: "−$20", to: 1300 });
  expect(monthSteps(data(), now, 1)).toBeNull();
});

test("dates, money and labels", () => {
  expect(utcMonth(Date.UTC(2026, 0, 31), 1)).toBe("2025-12");
  expect([money(1320.4), money(4.99), money(-92)]).toEqual(["$1,320", "$4.99", "−$92"]);
  expect(mrrPerWeek(data(), now, 12).length).toBe(8);
  expect(spreadLabels([50, 40, 45], 10)).toEqual([60, 40, 50]);
});
