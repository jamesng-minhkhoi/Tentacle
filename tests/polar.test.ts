import { afterAll, beforeAll, beforeEach, expect, mock, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Product } from "@/lib/types";
import { startFakePolar } from "./fake-polar";

mock.module("server-only", () => ({}));
const { readItems, readSales } = await import("@/server/polar");
const { connectPolar, disconnectPolar, pickPolarItem, polarChoices, polarConnection, refreshPolar, refreshPolarItems, savedPolar } = await import("@/server/polar-sales");
const { saveProduct, setProductRemoved, setSetting } = await import("@/server/db/products");
const { freshFor } = await import("@/server/freshness");
const { revenueActivity } = await import("@/server/revenue");

const dir = mkdtempSync(join(tmpdir(), "tentacle-polar-"));
const fake = startFakePolar();
const before = { dir: process.env.TENTACLE_DATA_DIR, url: process.env.TENTACLE_FAKE_POLAR_URL };
const restore = (name: string, value: string | undefined) => { if (value === undefined) delete process.env[name]; else process.env[name] = value; };
const product = (id: string): Product => ({ id, slug: id, name: id, folderPath: dir, siteUrl: null, repoUrl: null, modules: ["revenue"], icon: null, createdAt: 1 });
beforeAll(async () => {
  process.env.TENTACLE_DATA_DIR = dir; process.env.TENTACLE_FAKE_POLAR_URL = fake.url;
  await saveProduct(product("one")); await saveProduct(product("two"));
});
beforeEach(() => { fake.state.trouble = "none"; });
afterAll(() => { fake.stop(); restore("TENTACLE_DATA_DIR", before.dir); restore("TENTACLE_FAKE_POLAR_URL", before.url); rmSync(dir, { recursive: true, force: true }); });

const token = "polar_oat_test_token";
const now = Date.UTC(2026, 11, 23, 12);
async function requests(work: () => Promise<unknown>) {
  const start = fake.state.paths.length;
  await work().catch(() => undefined);
  return fake.state.paths.length - start;
}
const names = async (id: string) => (await polarChoices(id)).map((c) => `${c.mine ? "x" : "-"} ${c.name}`);

test("it reads every page of products, says what each costs, and only ever reads", async () => {
  const items = await readItems(token);
  expect(items.map((i) => i.about)).toEqual(["One-time · $69", "One-time · $138", "Subscription · $145 a year", "One-time · $12"]);
  const sales = await readSales(token, items.slice(0, 1), now);
  const sold = sales.days.filter((d) => d.sold);
  expect(sold[0]).toMatchObject({ oneTime: 69, subscriptions: 0, kept: 65.05, sold: 1, started: 1 });
  expect(sales).toMatchObject({ recurring: false, picks: ["life"], sellers: [{ name: "Lifetime license" }] });
  expect([...fake.state.methods]).toEqual(["GET"]);
  expect(fake.state.paths.every((p) => !p.includes("polar_oat"))).toBe(true);
});

test("a bad token or a strange answer stops the read, and never becomes a zero", async () => {
  const items = await readItems(token);
  for (const [trouble, kind] of [["unauthorized", "rejected"], ["no-permission", "permission"], ["busy", "busy"], ["strange", "unreadable"]] as const) {
    fake.state.trouble = trouble;
    expect(await readSales(token, items, now).then(() => "read", (e) => e.kind)).toBe(kind);
  }
});

test("a token that fails changes nothing", async () => {
  expect(connectPolar("sk_test_12345678")).rejects.toThrow("polar_oat_");
  fake.state.trouble = "no-permission";
  expect(connectPolar(token)).rejects.toThrow("missing a permission");
  expect(await polarConnection()).toBeNull();
});

test("a Polar product belongs to one product here, and is free again when that one is removed", async () => {
  expect(await connectPolar(token)).toEqual({ organization: "Sample org", items: 3 });
  await pickPolarItem("one", "life", true);
  expect(await names("one")).toEqual(["x Lifetime license", "- Three devices", "- Pro, yearly"]);
  expect(await names("two")).toEqual(["- Three devices", "- Pro, yearly"]);
  expect(pickPolarItem("two", "life", true)).rejects.toThrow("Another product uses this");
  await setProductRemoved("one", true);
  expect(await names("two")).toContain("- Lifetime license");
  await setProductRemoved("one", false);
});

test("a new pick is read at once, fresh numbers cost no requests, and a failure keeps the last ones", async () => {
  expect(await savedPolar("one")).toEqual({ data: null, waiting: true });
  expect(await requests(() => Promise.all([refreshPolar("one"), refreshPolar("one")]))).toBe(2);
  expect(await requests(() => refreshPolar("one"))).toBe(0);
  expect(await requests(() => refreshPolar("two"))).toBe(0);
  await pickPolarItem("one", "yearly", true);
  expect((await savedPolar("one")).waiting).toBe(true);
  expect(await requests(() => refreshPolar("one"))).toBe(3);
  const { data } = await savedPolar("one");
  expect(data).toMatchObject({ recurring: true, picks: ["life", "yearly"] });
  await setSetting("polar:one", JSON.stringify({ ...data, fetchedAt: Date.now() - freshFor.polar - 1000 }));
  fake.state.trouble = "unauthorized";
  expect(refreshPolar("one")).rejects.toThrow("didn't accept this token");
  await refreshPolar("one").catch(() => undefined);
  expect(await polarConnection()).toMatchObject({ state: "key-rejected" });
  expect((await revenueActivity("one")).data).toMatchObject({ mrr: 120, paying: 10 });
  expect(await requests(() => refreshPolar("one"))).toBe(0);
});

test("the list notices a new Polar product, at most once an hour", async () => {
  await connectPolar(token);
  expect(await requests(refreshPolarItems)).toBe(0);
  await setSetting("polar", JSON.stringify({ ...await polarConnection(), itemsAt: 0 }));
  fake.state.products.push({ id: "icons", name: "Icon pack", is_recurring: false, is_archived: false, prices: [] });
  expect(await refreshPolarItems()).toBe(true);
  expect(await names("two")).toContain("- Icon pack");
});

test("disconnecting takes the sales out of Revenue, and connecting again brings the picks back", async () => {
  await disconnectPolar();
  expect(await revenueActivity("one")).toMatchObject({ data: null, waiting: false });
  await connectPolar(token);
  expect((await revenueActivity("one")).data?.polar?.picks).toEqual(["life", "yearly"]);
});
