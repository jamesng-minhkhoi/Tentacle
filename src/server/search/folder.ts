import "server-only";
import { readdir, realpath, rename, stat, unlink, writeFile } from "node:fs/promises";
import { basename, dirname, join, sep } from "node:path";
import { repoFrom } from "@/lib/product-folder";
import { repoName } from "@/lib/repo";
import { host } from "@/lib/search";
import type { Product } from "@/lib/types";
import { UserError } from "../action";
import { readInside } from "../products";

/** What the product's folders say about where it lives. */
export type Place = { siteFolder: string | null; siteRepo: string | null; worker: string | null; bundleId: string | null; playApp: string | null };

const siteFiles = ["public/robots.txt", "public/llms.txt", "src/app/sitemap.ts", "app/sitemap.ts", "next-sitemap.config.js", "robots.txt", "CNAME", "index.html"];

async function isSite(folder: string, name: string) {
  const texts = await Promise.all(siteFiles.map((f) => readInside(folder, f)));
  return texts.some((t) => t.includes(name));
}

/** The website is often a folder next to the app, so the product's own folder is tried first, then its neighbours. */
async function findSiteFolder(product: Product): Promise<string | null> {
  if (!product.siteUrl) return null;
  const name = host(product.siteUrl);
  if (await isSite(product.folderPath, name)) return product.folderPath;
  const parent = dirname(product.folderPath);
  const near = await readdir(parent, { withFileTypes: true }).catch(() => []);
  const found: string[] = [];
  for (const entry of near.filter((e) => e.isDirectory() && !e.name.startsWith(".")).slice(0, 80)) {
    const folder = join(parent, entry.name);
    if (folder !== product.folderPath && await isSite(folder, name)) found.push(folder);
  }
  return found.length === 1 ? found[0] : null; // Two candidates: better to offer a copy than to change the wrong one.
}

export async function findPlace(product: Product): Promise<Place> {
  const siteFolder = await findSiteFolder(product);
  const site = async (file: string) => (siteFolder ? readInside(siteFolder, file) : "");
  const [git, wrangler, toml, app, config] = await Promise.all([
    site(".git/config"), site("wrangler.jsonc"), site("wrangler.toml"), readInside(product.folderPath, "app.json"), readInside(product.folderPath, "app.config.ts"),
  ]);
  const first = (pattern: RegExp, ...texts: string[]) => texts.map((t) => pattern.exec(t)?.[1]).find(Boolean) ?? null;
  return {
    siteFolder, siteRepo: git ? repoName(repoFrom(git, null)) : null,
    worker: first(/(?:^|[{,])\s*"?name"?\s*[:=]\s*"([\w-]+)"/m, wrangler, toml),
    bundleId: first(/"?bundleIdentifier"?\s*:\s*["']([\w.-]+)["']/, app, config),
    playApp: first(/"?package"?\s*:\s*["']([\w.]+)["']/, app, config),
  };
}

const skipped = new Set(["node_modules", "dist", "build", "out", "coverage"]);

async function walk(folder: string, wanted: (path: string) => boolean): Promise<string[]> {
  const found: string[] = [];
  const queue = [""];
  for (let seen = 0; queue.length && seen < 3000; seen++) {
    const at = queue.shift()!;
    for (const entry of await readdir(join(folder, at), { withFileTypes: true }).catch(() => [])) {
      const path = at ? `${at}/${entry.name}` : entry.name;
      if (entry.isDirectory() && !skipped.has(entry.name) && !entry.name.startsWith(".")) queue.push(path);
      else if (entry.isFile() && wanted(path)) found.push(path);
    }
  }
  return found;
}

/** The one text file behind a page, by its address. Null when there is none or more than one. */
export async function pageFile(folder: string, page: string): Promise<string | null> {
  const slug = decodeURIComponent(new URL(page).pathname).split("/").filter(Boolean).at(-1);
  if (!slug || !/^[\w.-]+$/.test(slug)) return null;
  const files = await walk(folder, (path) => [`${slug}.mdx`, `${slug}.md`, `${slug}.html`].includes(basename(path)));
  return files.length === 1 ? files[0] : null;
}

/** What the product really does, in its own words: README and the docs next to it. */
export async function productFacts(product: Product): Promise<string> {
  const docs = (await walk(product.folderPath, (path) => /^(README|CONTEXT)\.md$|^docs\/(features\/)?[^/]+\.md$/i.test(path))).sort((a, b) => Number(/readme/i.test(b)) - Number(/readme/i.test(a)));
  let facts = "";
  for (const path of docs.slice(0, 60)) facts += `\n\n## ${path}\n${(await readInside(product.folderPath, path)).slice(0, 8000)}`;
  return facts.slice(0, 120_000);
}

async function safePath(folder: string, file: string) {
  const parent = await realpath(dirname(join(folder, file))).catch(() => { throw new UserError(`Can't find the folder for ${file}.`); });
  const root = await realpath(folder);
  if (parent !== root && !parent.startsWith(root + sep)) throw new UserError("That file is outside the site's folder.");
  return join(parent, basename(file));
}

async function write(path: string, content: string) {
  const temp = `${path}.tentacle-${process.pid}`;
  const mode = await stat(path).then((s) => s.mode, () => 0o644);
  await writeFile(temp, content, { mode, flag: "wx" });
  await rename(temp, path);
}

/** Swaps one exact piece of text. If the file changed since the draft was written, nothing is touched. An empty `before` makes a new file. */
export async function swapText(folder: string, file: string, before: string, after: string) {
  const path = await safePath(folder, file);
  const now = await stat(path).then((s) => s, () => null);
  const changed = () => new UserError(`${file} changed since this draft was written, so nothing was saved. Copy the text instead.`);
  if (!after) throw new UserError("There is no new text to save.");
  if (!before) {
    if (now) throw changed();
    return write(path, after);
  }
  if (!now?.isFile() || now.size > 250_000 || await realpath(path) !== path) throw changed();
  const text = await readInside(await realpath(folder), file);
  if (text.split(before).length !== 2) throw changed();
  await write(path, text.split(before).join(after));
}

/** Takes back a file Tentacle made, only while it still holds exactly what Tentacle wrote. */
export async function removeNew(folder: string, file: string, content: string) {
  const path = await safePath(folder, file);
  if (await readInside(await realpath(folder), file) !== content) throw new UserError(`${file} was changed since, so it was left in place.`);
  await unlink(path);
}
