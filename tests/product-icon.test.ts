import { afterAll, expect, mock, test } from "bun:test";
import { mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import sharp from "sharp";
import { parseIcon, symbolIcon, symbolIds } from "@/lib/product-icon";

mock.module("server-only", () => ({}));
const data = mkdtempSync(join(tmpdir(), "tentacle-icons-"));
const work = realpathSync(mkdtempSync(join(homedir(), ".tentacle-test-")));
const before = process.env.TENTACLE_DATA_DIR;
process.env.TENTACLE_DATA_DIR = data;
const { getProduct } = await import("@/server/db/products");
const { addProduct } = await import("@/server/products");
const { addIcon, changeIcon, findIcons, giveIcons } = await import("@/server/icons");
const { readMedia } = await import("@/server/media");
afterAll(() => {
  for (const dir of [data, work]) rmSync(dir, { recursive: true, force: true });
  if (before === undefined) delete process.env.TENTACLE_DATA_DIR; else process.env.TENTACLE_DATA_DIR = before;
});

/** Two colors side by side, so it is not blank. */
const picture = (color: string, width = 80, height = 80) => sharp({ create: { width, height, channels: 4, background: color } })
  .composite([{ input: { create: { width: width / 2, height, channels: 4, background: "white" } }, left: 0, top: 0 }]).png().toBuffer();
const flat = sharp({ create: { width: 64, height: 64, channels: 3, background: "white" } }).png().toBuffer();
let count = 0;
function folder(files: Record<string, string | Buffer>) {
  const root = join(work, `p${++count}`);
  mkdirSync(root);
  for (const [name, content] of Object.entries(files)) { mkdirSync(dirname(join(root, name)), { recursive: true }); writeFileSync(join(root, name), content); }
  return root;
}
const add = (folderPath: string) => addProduct({ folderPath, name: "Sample", siteUrl: "", repoUrl: "" });
const app = (icons: object) => JSON.stringify({ expo: icons });

test("only known icon values are accepted", () => {
  for (const id of symbolIds) expect(parseIcon(symbolIcon(id))).toEqual({ symbol: id });
  expect(parseIcon("letter")).toEqual({});
  for (const bad of ["", "symbol:nope", "symbol:constructor", "file:../../secret.png", "file:icon-1.png", `file:icon-${"a".repeat(32)}.png\n`]) expect(parseIcon(bad)).toBeNull();
});

test("a new product takes the iPhone icon, and offers the dark one and the website's", async () => {
  const root = folder({
    "app.json": app({ icon: "./assets/icon.png", ios: { icon: { light: "./assets/light.png", dark: "./assets/dark.png" } } }),
    "assets/icon.png": await picture("green"), "assets/light.png": await picture("blue"), "assets/dark.png": await picture("black"), "apps/web/src/app/icon.png": await picture("red"),
  });
  const found = await findIcons(root);
  expect(found.pictures.map((p) => p.label)).toEqual(["App icon", "App icon, dark", "Website icon"]);
  expect((await add(root)).icon).toBe(found.pictures[0].value);
});

test("blank, broken, missing and outside files are left out", async () => {
  const blank = await findIcons(folder({ "public/icon.png": await flat }));
  expect(blank).toEqual({ pictures: [], skipped: "blank" });
  writeFileSync(join(work, "outside.png"), await picture("blue"));
  for (const root of [folder({ "app.json": "not json" }), folder({ "app.json": app({ icon: "../outside.png" }) }), folder({ "public/icon.png": "not a picture" }), folder({ "app.json": app({ icon: "./gone.png" }) })]) {
    expect(await findIcons(root)).toEqual({ pictures: [], skipped: null });
  }
  expect((await add(folder({}))).icon).toBeNull();
});

test("a product without an icon gets one later, but a chosen one stays", async () => {
  const [waiting, chosen] = [folder({}), folder({})];
  const [a, b] = [await add(waiting), await add(chosen)];
  await changeIcon(b.id, "letter");
  for (const root of [waiting, chosen]) { mkdirSync(join(root, "public")); writeFileSync(join(root, "public/icon.png"), await picture("teal")); }
  await giveIcons();
  expect((await getProduct(a.id))?.icon).toStartWith("file:icon-");
  expect((await getProduct(b.id))?.icon).toBe("letter");
});

test("your own picture is cropped to a square and outlives its file", async () => {
  const p = await add(folder({}));
  const value = await addIcon(p.id, "wide.png", await picture("purple", 300, 100));
  expect((await getProduct(p.id))?.icon).toBe(value);
  const { width, height } = await sharp((await readMedia(parseIcon(value)!.file!))!.bytes).metadata();
  expect([width, height]).toEqual([256, 256]);
  await changeIcon(p.id, null);
  await changeIcon(p.id, value);
  expect((await getProduct(p.id))?.icon).toBe(value);
});

test("a file that can't be used says why and changes nothing", async () => {
  const p = await add(folder({}));
  await changeIcon(p.id, "symbol:paw");
  const kept = readdirSync(join(data, "media")).length;
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><rect width="5" height="9"/></svg>');
  expect(addIcon(p.id, "logo.svg", svg)).rejects.toThrow("That file is an SVG. Use a PNG, JPG or WebP.");
  expect(addIcon(p.id, "plan.pdf", Buffer.from("%PDF-1.7"))).rejects.toThrow("That file is a PDF. Use a PNG, JPG or WebP.");
  expect(addIcon(p.id, "broken.png", Buffer.from("nope"))).rejects.toThrow("can't be opened");
  expect(changeIcon(p.id, `file:icon-${"0".repeat(32)}.png`)).rejects.toThrow("isn't here anymore");
  expect(changeIcon("missing", "letter")).rejects.toThrow("no longer exists");
  await Bun.sleep(50);
  expect((await getProduct(p.id))?.icon).toBe("symbol:paw");
  expect(readdirSync(join(data, "media")).length).toBe(kept);
});
