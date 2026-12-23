import { afterAll, beforeEach, expect, mock, test } from "bun:test";
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@libsql/client";
import { isOn } from "@/lib/modules";
import type { Product } from "@/lib/types";
import { startFakeSearch } from "./fake-search";

mock.module("server-only", () => ({}));
const data = mkdtempSync(join(tmpdir(), "tentacle-settings-"));
const work = realpathSync(mkdtempSync(join(homedir(), ".tentacle-test-")));
const saved = { TENTACLE_DATA_DIR: process.env.TENTACLE_DATA_DIR, TENTACLE_FAKE_SEARCH_URL: process.env.TENTACLE_FAKE_SEARCH_URL };
process.env.TENTACLE_DATA_DIR = data;
const fake = startFakeSearch();
process.env.TENTACLE_FAKE_SEARCH_URL = fake.url;
const { getProduct, saveProduct } = await import("@/server/db/products");
const { changeDetail, setModule } = await import("@/server/products");
const { migrations } = await import("@/server/db/schema");
const search = await import("@/server/search");

const folder = (name: string) => { const path = join(work, name); mkdirSync(path, { recursive: true }); return path; };
let count = 0;
async function product(): Promise<Product> {
  const id = `s${++count}`;
  const p: Product = { id, slug: id, name: "Sample", folderPath: folder(id), siteUrl: "https://www.example.com", repoUrl: null, modules: ["posts", "website", "mobile", "development", "revenue"], iconAssetId: null, createdAt: 1 };
  await saveProduct(p);
  return p;
}
beforeEach(() => { fake.state.trouble = "none"; fake.state.asked = []; });
afterAll(async () => {
  await fake.stop();
  for (const dir of [data, work]) rmSync(dir, { recursive: true, force: true });
  for (const [name, value] of Object.entries(saved)) { if (value === undefined) delete process.env[name]; else process.env[name] = value; }
});

test("products from before modules keep everything they showed", async () => {
  const old = createClient({ url: ":memory:" });
  for (const step of migrations.slice(0, 2)) for (const sql of step) await old.execute(sql);
  const add = (id: string, areas: string[]) => old.execute({ sql: "INSERT INTO product (id, slug, name, folder_path, areas, created_at) VALUES (?,?,?,?,?,1)", args: [id, id, id, `/${id}`, JSON.stringify(areas)] });
  await add("all", ["growth", "development", "revenue"]);
  await add("some", ["development"]);
  for (const sql of migrations[2]) await old.execute(sql);
  const rows = (await old.execute("SELECT areas FROM product ORDER BY id")).rows.map((r) => JSON.parse(String(r.areas)));
  expect(rows).toEqual([["posts", "website", "mobile", "development", "revenue"], ["development"]]);
});

test("switching a module off and on changes only that module", async () => {
  const p = await product();
  await setModule(p.id, "mobile", false);
  expect((await getProduct(p.id))?.modules).toEqual(["posts", "website", "development", "revenue"]);
  await setModule(p.id, "mobile", false);
  await setModule(p.id, "mobile", true);
  expect((await getProduct(p.id))?.modules).toEqual(p.modules);
});

test("a module that is off isn't read, and keeps its key", async () => {
  const p = await product();
  await search.saveGoogleClient("123-abc.apps.googleusercontent.com", "made-up-secret-1");
  const page = await fetch(await search.startGoogle(p, null, "3000"), { redirect: "manual" });
  const back = new URL(page.headers.get("location")!).searchParams;
  await search.answerGoogle(back.get("state")!, back.get("code"));
  const before = await search.searchSources(p.id);
  expect(before.google?.state).toBe("connected");
  for (const id of ["website", "mobile"] as const) await setModule(p.id, id, false);
  const off = (await getProduct(p.id))!;
  expect(isOn(off, "website", "mobile")).toBe(false);
  fake.state.asked = [];
  for (const part of ["quick", "slow"] as const) expect(await search.refreshSearch(off, part)).toEqual({ changed: false, failed: [] });
  expect(fake.state.asked).toEqual([]);
  expect((await search.searchSources(p.id)).google).toEqual(before.google);
});

test("a changed address keeps the Google sign-in and is read again", async () => {
  const p = await product();
  await search.saveGoogleClient("123-abc.apps.googleusercontent.com", "made-up-secret-1");
  const page = await fetch(await search.startGoogle(p, null, "3000"), { redirect: "manual" });
  const back = new URL(page.headers.get("location")!).searchParams;
  await search.answerGoogle(back.get("state")!, back.get("code"));
  await changeDetail(p.id, "siteUrl", "other.example");
  expect((await search.searchSources(p.id)).google).toMatchObject({ property: null, reading: true });
  await search.refreshSearch((await getProduct(p.id))!, "slow"); // Google has no such website, so this fails.
  const late = search.refreshSearch((await getProduct(p.id))!, "quick"); // Still reading when the address changes back.
  await changeDetail(p.id, "siteUrl", "www.example.com");
  await late;
  expect((await search.searchActivity((await getProduct(p.id))!)).status).toBeNull();
  await search.refreshSearch((await getProduct(p.id))!, "slow");
  expect((await search.searchSources(p.id)).google).toMatchObject({ property: "sc-domain:example.com", reading: false });
});

test("details are read the way people write them, and answer with the old value for Undo", async () => {
  const p = await product();
  expect(await changeDetail(p.id, "siteUrl", "other.example")).toEqual({ before: "https://www.example.com", after: "https://other.example" });
  expect(await changeDetail(p.id, "siteUrl", "")).toEqual({ before: "https://other.example", after: "" });
  for (const typed of ["me/app", "github.com/me/app", "https://github.com/me/app"]) expect((await changeDetail(p.id, "repoUrl", typed)).after).toBe("https://github.com/me/app");
  expect(changeDetail(p.id, "siteUrl", "not a site")).rejects.toThrow("example.com");
  expect(changeDetail(p.id, "repoUrl", "gitlab.com/me/app/x")).rejects.toThrow("GitHub");
  expect(changeDetail(p.id, "name", "  ")).rejects.toThrow("name");
});

test("a product can move to a free folder, not to another product's", async () => {
  const [one, two] = [await product(), await product()];
  expect((await changeDetail(one.id, "folderPath", one.folderPath)).after).toBe(one.folderPath);
  expect((await changeDetail(one.id, "folderPath", folder("moved"))).after).toBe(join(work, "moved"));
  expect(changeDetail(one.id, "folderPath", two.folderPath)).rejects.toThrow("already uses");
});
