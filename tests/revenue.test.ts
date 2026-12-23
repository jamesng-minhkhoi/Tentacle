import { afterAll, beforeEach, expect, mock, test } from "bun:test";
import { churnStat, monthSteps, mrrPerWeek, mrrStat, newPaying, payingStat } from "@/features/revenue/summary";
import { averageSaleStat, checkoutStat, keptSteps, revenuePerMonth, revenueStat, sellerBars, soldStat, sourceBars } from "@/features/revenue/sales";
import { toBooks } from "@/lib/books";
import { spreadLabels } from "@/components/shared/chart-scale";
import { money, utcMonth, type PolarData, type PolarDay, type RevenueData } from "@/lib/revenue";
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
  expect(one).toMatchObject({ mrr: 1320, paying: 73 });
  expect(one.sales?.at(-1)).toMatchObject({ subscriptions: 30, oneTime: 20 });
  expect(one.sellers?.map((s) => [s.name, s.days.at(-1)?.value, s.days.at(-1)?.sold])).toEqual([["pro_monthly", 30, 2], ["starter_monthly", 20, 1]]);
  expect([...objects.state.methods]).toEqual(["GET"]);
  expect(objects.state.paths.every((p) => !p.includes("sk_"))).toBe(true);
});

test("a number RevenueCat can't give is unknown; a bad key or strange answer stops the read", async () => {
  objects.state.trouble = "no-sales";
  expect(await read()).toMatchObject({ mrr: 1320, sales: null, sellers: null });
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
const app = (part: Partial<RevenueData> = {}): RevenueData => ({
  project: "App", fetchedAt: now, mrr: 1320, paying: 73, mrrDays: [{ day: "2026-11-01", value: 1000 }, { day: "2026-12-01", value: 1178 }], payingDays: [{ day: "2026-11-01", value: 64 }],
  newPaying: [{ day: "2026-12-22", value: 3 }, { day: "2026-12-01", value: 5 }],
  sales: [{ day: "2026-11-10", subscriptions: 400, oneTime: 100 }, { day: "2026-11-28", subscriptions: 900, oneTime: 0 }, { day: "2026-12-05", subscriptions: 500, oneTime: 90 }],
  sellers: [{ name: "pro_monthly", days: [{ day: "2026-12-05", value: 590, sold: 9 }] }],
  months: [{ month: "2026-12", new: 196, returning: 0, upgrades: 38, churned: 92, downgrades: 0 }], churn: [{ month: "2026-10", rate: 5.7, active: 53, lost: 3 }, { month: "2026-11", rate: 6.8, active: 59, lost: 4 }, { month: "2026-12", rate: 1, active: 73, lost: 1 }], ...part,
});
const data = (part: Partial<RevenueData> = {}) => toBooks(app(part), null)!;

test("stats compare with a month ago and never invent a zero", () => {
  expect(mrrStat([data()], now)).toMatchObject({ value: "$1,320", note: "+32% vs last month", tone: "up" });
  expect(mrrStat([data(), data({ mrr: 680 })], now).value).toBe("$2,000");
  expect(mrrStat([], now)).toMatchObject({ value: null, note: "Not connected" });
  expect(mrrStat([data({ mrrDays: [] })], now).note).toBe("Nothing to compare last month");
  expect(payingStat(data(), now)).toMatchObject({ value: "73", note: "+9 vs last month" });
  expect(payingStat(data({ paying: null }), now).value).toBeNull();
  expect(newPaying(data(), now, 7)).toBe(3);
  expect(newPaying(null, now, 7)).toBeNull();
});

test("churn is the last whole month, and more churn is bad", () => {
  expect(churnStat(data(), now)).toMatchObject({ label: "Churn, November", value: "6.8%", note: "+1.1 pts, getting worse", tone: "down" });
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

const polarDay = (day: string, part: Partial<PolarDay> = {}): PolarDay => ({ day, subscriptions: 0, oneTime: 0, kept: 0, sold: 0, mrr: 0, paying: 0, started: 0, lost: 0, checkouts: 0, paid: 0, ...part });
const once: PolarData = {
  fetchedAt: now - 1000, picks: ["life"], recurring: false, sellers: [{ name: "Lifetime license", days: [{ day: "2026-12-03", value: 276, sold: 4 }] }],
  days: [polarDay("2026-11-05", { oneTime: 450, kept: 420, sold: 6, checkouts: 60, paid: 6 }), polarDay("2026-11-30", { oneTime: 60, kept: 55, sold: 1 }), polarDay("2026-12-03", { oneTime: 414, kept: 391, sold: 5, started: 5, checkouts: 42, paid: 5 }), polarDay("2026-12-23")],
};
const subs: PolarData = {
  ...once, recurring: true, days: [polarDay("2026-10-31", { mrr: 100, paying: 10 }), polarDay("2026-11-15", { mrr: 80, paying: 9, lost: 1 }), polarDay("2026-12-01", { mrr: 90, paying: 9 }), polarDay("2026-12-23", { mrr: 128, paying: 11, subscriptions: 290, oneTime: 414, started: 2 })],
};

test("this month is compared with the same days of last month, not with all of it", () => {
  expect(revenueStat(data(), now)).toMatchObject({ value: "$590", note: "+18% vs Nov 1–23", tone: "up" });
  expect(revenueStat(data(), now, 1)).toMatchObject({ value: "$1,400", note: "Nothing sold in Oct" });
  expect(revenueStat(data(), Date.UTC(2026, 11, 1, 5)).note).toBe("Nothing sold Nov 1");
  expect(revenueStat(data({ sales: null }), now)).toMatchObject({ value: null, note: "RevenueCat didn't send this" });
  expect(revenuePerMonth(data().sales!, now).slice(-2)).toEqual([{ label: "Nov", value: 1400, top: 100 }, { label: "Dec", value: 590, top: 90 }]);
});

test("both stores add up, and one that sent nothing makes the total unknown", () => {
  const both = toBooks(app(), subs)!;
  expect(both).toMatchObject({ mrr: 1448, paying: 84, recurring: true, fetchedAt: now - 1000 });
  expect(revenueStat(both, now).value).toBe("$1,294");
  expect(newPaying(both, now, 7)).toBe(5);
  expect(churnStat(both, now)).toMatchObject({ value: "7.2%" });
  expect(sourceBars(both, now, 0)?.map((b) => `${b.label} · ${b.hint} ${b.text}`)).toEqual(["App Store and Google Play · RevenueCat $590", "One-time sales · Polar $414", "Subscriptions · Polar $290"]);
  expect(sellerBars(both, now, 0)?.map((b) => `${b.label} · ${b.hint} ${b.text}`)).toEqual(["pro_monthly · App stores $590", "Lifetime license · Polar $276"]);
  const unknown = toBooks(app({ sales: null, sellers: null, paying: null }), subs)!;
  expect([unknown.sales, unknown.paying, sourceBars(unknown, now, 0), sellerBars(unknown, now, 0)]).toEqual([null, null, null, null]);
});

test("Polar's change in MRR is one row, and the steps still add up", () => {
  const steps = (books = toBooks(app(), subs)!) => monthSteps(books, now, 0)!.map((s) => `${s.label} ${s.text}`);
  expect(steps()).toEqual(["Start of month $1,268", "New customers +$196", "Upgrades +$38", "Churned −$92", "Polar +$38", "Today $1,448"]);
  expect(steps(toBooks(null, subs)!)).toEqual(["Start of month $90", "Polar +$38", "Today $128"]);
});

test("a product with only one-time sales gets numbers that mean something for it", () => {
  expect(toBooks(null, once)).toMatchObject({ recurring: false, mrr: 0 });
  expect(soldStat(once, now)).toMatchObject({ value: "5", note: "1 fewer than Nov 1–23", tone: "down" });
  expect(averageSaleStat(once, now, 0)).toMatchObject({ value: "$82.80", note: "+$9.94 vs last month" });
  expect(checkoutStat(once, now, 0)).toMatchObject({ value: "12%", note: "5 of 42" });
  expect(keptSteps(once, now, 0)?.map((s) => `${s.label} ${s.text}`)).toEqual(["Revenue $414", "Fees −$23", "You keep $391"]);
  expect(sellerBars(toBooks(null, once)!, now, 0)?.[0]).toMatchObject({ label: "Lifetime license", hint: "4 sold", text: "$276" });
  const quiet = { ...once, days: [polarDay("2026-12-23")] };
  expect([averageSaleStat(quiet, now, 0).value, checkoutStat(quiet, now, 0).value, keptSteps(quiet, now, 0)]).toEqual([null, null, null]);
});
