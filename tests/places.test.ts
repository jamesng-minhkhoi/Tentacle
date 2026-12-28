import { afterAll, beforeAll, expect, mock, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { guessFits, isWebAddress, shortAudience, suits } from "@/lib/places";
import type { Product, Result } from "@/lib/types";

mock.module("server-only", () => ({}));
mock.module("next/headers", () => ({
  headers: async () => new Headers({ host: "127.0.0.1:3000", origin: "http://127.0.0.1:3000" }),
  cookies: async () => ({ get: () => undefined }),
}));
mock.module("next/cache", () => ({ revalidatePath: () => undefined }));

const dir = mkdtempSync(join(tmpdir(), "tentacle-places-"));
const previous = process.env.TENTACLE_DATA_DIR;
const { saveProduct } = await import("@/server/db/products");
const { findPlaces, getUse, listSkipped, placeTotals, productFits } = await import("@/server/db/places");
const { addPlace, removePlace, restoreUse, saveFits, saveUseField, setUse } = await import("@/features/places/actions");

const product: Product = { id: "p", slug: "p", name: "Demo", folderPath: dir, modules: ["mobile"], icon: null, siteUrl: null, repoUrl: null, createdAt: 1 };
const place = (id: string, priority: number, fits: string[]) => ({
  id, name: id, url: `https://example.com/${id}`, submit_url: null, region: "global", type: "launch", cost: "free", barrier: "low", fits,
  priority, verified: "official", checked: "2026-12-27",
});
const importFolder = () => spawnSync("bun", ["--conditions", "react-server", "scripts/import-places.ts", dir], { env: { ...process.env, TENTACLE_DATA_DIR: dir }, encoding: "utf8" });

beforeAll(async () => {
  writeFileSync(join(dir, "places.json"), JSON.stringify([place("second", 2, ["mac"]), place("first", 1, ["ios"])]));
  writeFileSync(join(dir, "avoid.json"), JSON.stringify([{ name: "Closed site", url: null, reason: "It shut down." }]));
  const done = importFolder();
  if (done.status !== 0) throw new Error(done.stderr);
  process.env.TENTACLE_DATA_DIR = dir;
  await saveProduct(product);
});
afterAll(() => {
  if (previous === undefined) delete process.env.TENTACLE_DATA_DIR;
  else process.env.TENTACLE_DATA_DIR = previous;
  rmSync(dir, { recursive: true, force: true });
});
function data<T>(result: Result<T>) {
  if (!result.ok) throw new Error(result.error);
  return result.data;
}
const best = { view: "best" as const, q: "", kind: null, region: null, cost: null };
const names = async (change = {}) => (await findPlaces({ ...best, ...change }, 60)).places.map((p) => p.name);

test("importing twice keeps one copy, best first", async () => {
  expect(importFolder().stdout).toContain("2 places, 1 to skip");
  expect(await names()).toEqual(["first", "second"]);
  expect(await names({ q: "SECOND" })).toEqual(["second"]);
  expect(await placeTotals()).toEqual({ places: 2, skipped: 1 });
  expect(await listSkipped("shut")).toHaveLength(1);
});

test("a product's fits decide which places suit it", async () => {
  expect(guessFits(["mobile"], "app")).toEqual(["ios", "android"]);
  expect((await productFits()).get("p")).toEqual(["ios", "android"]);
  data(await saveFits("p", ["mac"]));
  expect(suits({ fits: ["mac"] }, (await productFits()).get("p")!)).toBe(true);
  expect((await saveFits("p", [])).ok).toBe(false);
});

test("a status, its post and Undo", async () => {
  expect(data(await setUse("first", "p", "todo"))).toBeNull();
  data(await saveUseField("first", "p", "text", "Hello"));
  const before = data(await setUse("first", "p", "posted"));
  expect((await getUse("first", "p"))?.postedAt).toBeGreaterThan(0);
  expect((await saveUseField("first", "p", "link", "javascript:alert(1)")).ok).toBe(false);
  data(await restoreUse("first", "p", before));
  expect(await getUse("first", "p")).toMatchObject({ state: "todo", text: "Hello", postedAt: null });
  expect(await names({ view: "mine" })).toEqual(["first"]);
  data(await restoreUse("first", "p", null));
  expect(await names({ view: "mine" })).toEqual([]);
});

test("adding a place checks the address, refuses repeats and can be deleted", async () => {
  const draft = { url: "https://new.example.org/x", name: "", kind: "forum", region: "vietnam", cost: "free", productIds: ["p"] };
  expect(isWebAddress("file:///etc/passwd")).toBe(false);
  expect((await addPlace({ ...draft, url: "nope" })).ok).toBe(false);
  const id = data(await addPlace(draft));
  expect((await addPlace(draft)).ok).toBe(false);
  expect((await names())[0]).toBe("new.example.org");
  expect((await getUse(id, "p"))?.state).toBe("todo");
  data(await removePlace(id, true));
  expect(await names()).toEqual(["first", "second"]);
});

test("a row shows only the first thing about an audience", () => {
  expect(shortAudience("2.7K members, 195 posts in the last month (27 Dec 2026)")).toBe("2.7K members");
  expect(shortAudience("51,840 posts under the tag (Dec 2026)")).toBe("51,840 posts under the tag");
  expect(shortAudience(null)).toBeNull();
});
