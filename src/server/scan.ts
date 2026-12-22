import "server-only";
import { execFile } from "node:child_process";
import { constants } from "node:fs";
import { open, readdir, realpath } from "node:fs/promises";
import { dirname, join, sep } from "node:path";
import { promisify } from "node:util";
import { commitMoments, tagMoments, type Moment } from "@/lib/moments";
import type { Product } from "@/lib/types";
import { UserError } from "./action";
import { all } from "./db";
import { saveAsset } from "./db/create";

const exec = promisify(execFile);
export const recentDays = 14;
const maxMoments = 8;
const imageDirs = ["public", "assets", "src/assets", "app", "src/app"];
const imageName = /(?:logo|icon|mascot).*\.(?:png|jpe?g|webp)$/i;
const maxImageBytes = 20 * 1024 * 1024;

/** Read-only and local: never looks above the folder, never fetches, never runs a program the repo's config names. */
async function git(root: string, args: string[]): Promise<string> {
  const env: NodeJS.ProcessEnv = { ...process.env, GIT_CEILING_DIRECTORIES: dirname(root), GIT_OPTIONAL_LOCKS: "0", GIT_NO_LAZY_FETCH: "1", GIT_TERMINAL_PROMPT: "0" };
  for (const name of ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE"]) delete env[name];
  try {
    const safe = ["--no-optional-locks", "--no-pager", "-c", "core.fsmonitor=false", "-c", "log.showSignature=false", "-C", root];
    return (await exec("git", [...safe, ...args], { env, timeout: 5000, maxBuffer: 1024 * 1024 })).stdout;
  } catch {
    return ""; // Not a git folder, no commits yet, or too slow. There is simply nothing to show.
  }
}

const rootOf = (folder: string) => (folder ? realpath(/*turbopackIgnore: true*/ folder).catch(() => null) : Promise.resolve(null));

/** Includes removed assets, so something you removed never comes back. */
async function knownSources(productId: string) {
  return new Set((await all("SELECT source FROM asset WHERE product_id = ?", [productId])).map((r) => String(r.source)));
}

async function recentMoments(root: string): Promise<Moment[]> {
  const [log, tags] = await Promise.all([
    git(root, ["log", "--no-merges", "--no-color", "-n", "80", `--since=${recentDays}.days`, "--format=%H%x1f%ct%x1f%s"]),
    git(root, ["for-each-ref", "refs/tags", "--sort=-creatordate", "--count=5", "--format=%(refname:short)%1f%(creatordate:unix)"]),
  ]);
  const since = Date.now() - recentDays * 86_400_000;
  return [...tagMoments(tags, since), ...commitMoments(log)].sort((a, b) => b.at - a.at).slice(0, maxMoments);
}

/** Paths like "public/logo.png". Links are skipped, so nothing outside the folder is ever offered. */
async function findImages(root: string): Promise<string[]> {
  const found: string[] = [];
  for (const dir of imageDirs) {
    const path = join(root, dir);
    if ((await realpath(/*turbopackIgnore: true*/ path).catch(() => null)) !== path) continue;
    const entries = await readdir(/*turbopackIgnore: true*/ path, { withFileTypes: true }).catch(() => []);
    found.push(...entries.filter((e) => e.isFile() && imageName.test(e.name)).map((e) => `${dir}/${e.name}`));
  }
  return found;
}

/** Saves new moments and lists images worth adding. Nothing is copied until `readFolderImage`. */
export async function scanFolder(product: Product): Promise<{ added: number; images: string[] }> {
  const root = await rootOf(product.folderPath);
  if (!root) return { added: 0, images: [] };
  const [known, moments, images] = await Promise.all([knownSources(product.id), recentMoments(root), findImages(root)]);
  const fresh = moments.filter((m) => !known.has(m.source));
  for (const m of fresh) {
    // The id comes from the source, so two scans at once still save it once.
    await saveAsset({
      id: `${product.id}-${m.source.replace(" ", "-")}`, productId: product.id, kind: "moment", name: m.name, file: null, mime: null, width: null, height: null,
      text: m.text, source: m.source, usedCount: 0, createdAt: m.at,
    });
  }
  return { added: fresh.length, images: images.filter((path) => !known.has(`file ${path}`)).slice(0, 6) };
}

/** Only reads a path the scan itself would offer, and refuses links. */
export async function readFolderImage(product: Product, path: string): Promise<Buffer> {
  const root = await rootOf(product.folderPath);
  if (!root || !(await findImages(root)).includes(path)) throw new UserError("That file isn't in the product's folder anymore.");
  const full = join(root, path);
  if (!full.startsWith(root + sep)) throw new UserError("That file isn't in the product's folder anymore.");
  const file = await open(full, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    if ((await file.stat()).size > maxImageBytes) throw new UserError("That file is too big. Use one under 20 MB.");
    return await file.readFile();
  } finally {
    await file.close();
  }
}
