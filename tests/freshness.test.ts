import { afterAll, beforeAll, expect, mock, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startFakeRevenueCat } from "./fake-revenuecat";

mock.module("server-only", () => ({}));
const { readIfDue, forgetFailure, retryAfter, freshFor } = await import("@/server/freshness");
const { connectRevenue, refreshRevenue, savedRevenue } = await import("@/server/revenue");
const { setSetting } = await import("@/server/db/products");

const dir = mkdtempSync(join(tmpdir(), "tentacle-fresh-"));
const fake = startFakeRevenueCat();
const before = { dir: process.env.TENTACLE_DATA_DIR, url: process.env.TENTACLE_FAKE_REVENUECAT_URL };
const restore = (name: string, value: string | undefined) => { if (value === undefined) delete process.env[name]; else process.env[name] = value; };
beforeAll(() => { process.env.TENTACLE_DATA_DIR = dir; process.env.TENTACLE_FAKE_REVENUECAT_URL = fake.url; });
afterAll(() => { fake.stop(); restore("TENTACLE_DATA_DIR", before.dir); restore("TENTACLE_FAKE_REVENUECAT_URL", before.url); rmSync(dir, { recursive: true, force: true }); });

async function requests(work: () => Promise<unknown>) {
  const start = fake.state.paths.length;
  await work().catch(() => undefined);
  return fake.state.paths.length - start;
}
async function age(ms: number) {
  const saved = (await savedRevenue("p1"))!;
  await setSetting("revenue:p1", JSON.stringify({ ...saved, data: { ...saved.data, fetchedAt: Date.now() - ms } }));
}

test("fresh numbers cost no requests, old ones are read once however many screens ask", async () => {
  await connectRevenue("p1", "sk_test_key_1");
  expect(await requests(() => Promise.all([refreshRevenue("p1"), refreshRevenue("p1")]))).toBe(0);
  await age(freshFor.revenuecat - 60_000);
  expect(await requests(() => refreshRevenue("p1"))).toBe(0);
  await age(freshFor.revenuecat + 60_000);
  expect(await requests(() => Promise.all([refreshRevenue("p1"), refreshRevenue("p1"), refreshRevenue("p1")]))).toBe(9);
});

test("a failed read keeps the numbers and isn't repeated on every visit", async () => {
  await age(freshFor.revenuecat * 2);
  fake.state.trouble = "busy";
  expect(await requests(() => refreshRevenue("p1"))).toBeGreaterThan(0);
  expect(await savedRevenue("p1")).toMatchObject({ state: "offline", data: { mrr: 1320 } });
  expect(await requests(() => refreshRevenue("p1"))).toBe(0);
  expect(refreshRevenue("p1")).rejects.toThrow("request limit");
  fake.state.trouble = "none";
  await connectRevenue("p1", "sk_test_key_2");
  await age(freshFor.revenuecat * 2);
  expect(await requests(() => refreshRevenue("p1"))).toBe(9);
});

test("it asks again after the wait, and at once when nothing is saved yet", async () => {
  let calls = 0;
  const fail = async (): Promise<boolean> => { calls++; throw new Error("down"); };
  const ask = (fetchedAt: number | null, now = Date.now()) => readIfDue("t", 1000, fetchedAt, fail, now).catch(() => undefined);
  await ask(0); await ask(0);
  expect(calls).toBe(1);
  await ask(0, Date.now() + retryAfter + 1000);
  expect(calls).toBe(2);
  await ask(null);
  expect(calls).toBe(3);
  forgetFailure("t");
  await ask(0);
  expect(calls).toBe(4);
});
