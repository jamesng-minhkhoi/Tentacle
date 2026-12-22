import "server-only";
import { open, realpath, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, isAbsolute, join, sep } from "node:path";
import { plainUrl, readmeName, readmeSite, repoFrom, slugify, title } from "@/lib/product-folder";
import type { Product } from "@/lib/types";
import { UserError } from "./action";
import { all, newId } from "./db";
import { getProduct, listProducts, saveProduct } from "./db/products";

export type FolderFacts = { folderPath: string; name: string; siteUrl: string; repoUrl: string };
export type NewProductInput = FolderFacts;

const maxRead = 256 * 1024;

/** The real folder behind what was typed. Only folders inside the home folder are allowed. */
async function resolveFolder(input: string): Promise<string> {
  const typed = input.trim().replace(/^(['"])(.*)\1$/, "$2");
  if (!typed) throw new UserError("Enter the folder this product lives in.");
  const path = typed === "~" || typed.startsWith("~/") ? join(homedir(), typed.slice(1)) : typed;
  if (!isAbsolute(path)) throw new UserError("Enter the full path, starting with / or ~.");
  let real: string;
  try {
    real = await realpath(path);
    if (!(await stat(real)).isDirectory()) throw new UserError(`${typed} is a file. Enter the folder it is in.`);
  } catch (error) {
    if (error instanceof UserError) throw error;
    throw new UserError(`Can't open ${typed}. Check that the folder exists.`);
  }
  if (!real.startsWith((await realpath(homedir())) + sep)) throw new UserError("Choose a folder inside your home folder.");
  return real;
}

/** Reads the start of a file that really lives in the folder. Anything else counts as missing. */
export async function readInside(folder: string, name: string): Promise<string> {
  try {
    const path = await realpath(join(folder, name));
    if (!path.startsWith(folder + sep) || !(await stat(path)).isFile()) return "";
    const file = await open(path, "r");
    try {
      const { buffer, bytesRead } = await file.read(Buffer.alloc(maxRead), 0, maxRead, 0);
      return buffer.subarray(0, bytesRead).toString("utf8");
    } finally { await file.close(); }
  } catch { return ""; }
}

type Manifest = { name?: unknown; homepage?: unknown; repository?: unknown };
function manifest(source: string): Manifest {
  try {
    const value: unknown = JSON.parse(source);
    return value && typeof value === "object" ? value : {};
  } catch { return {}; }
}

/** Looks at package.json, README and .git/config. Reads only; never runs or changes anything in the folder. */
export async function readProductFolder(input: string): Promise<FolderFacts> {
  const folderPath = await resolveFolder(input);
  await refuseDuplicate(folderPath);
  const [pkgText, readme, gitConfig] = await Promise.all(["package.json", "README.md", ".git/config"].map((f) => readInside(folderPath, f)));
  const pkg = manifest(pkgText);
  const repoUrl = repoFrom(gitConfig, pkg.repository);
  const homepage = typeof pkg.homepage === "string" ? plainUrl(pkg.homepage) : null;
  const site = homepage && !homepage.startsWith("https://github.com/") ? homepage : readmeSite(readme);
  const pkgName = typeof pkg.name === "string" ? title(pkg.name.replace(/^@[^/]+\//, "")) : "";
  return { folderPath, name: readmeName(readme) || pkgName || title(basename(folderPath)), siteUrl: site ?? "", repoUrl: repoUrl ?? "" };
}

async function refuseDuplicate(folderPath: string) {
  const same = (await listProducts()).find((p) => p.folderPath === folderPath);
  if (same) throw new UserError(`${same.name} already uses this folder.`);
}

export function cleanName(value: string) {
  const name = value.replace(/\s+/g, " ").trim();
  if (!name) throw new UserError("Give the product a name.");
  if (name.length > 60) throw new UserError("Keep the name under 60 characters.");
  return name;
}

function optionalUrl(value: string, what: string) {
  if (!value.trim()) return null;
  const url = plainUrl(value);
  if (!url) throw new UserError(`The ${what} must be a full address, starting with https://`);
  return url;
}

/** Removed products keep their slug, so putting one back never clashes. */
async function freeSlug(name: string) {
  const taken = new Set((await all("SELECT slug FROM product")).map((r) => String(r.slug)));
  const base = slugify(name);
  let slug = base;
  for (let i = 2; taken.has(slug); i++) slug = `${base}-${i}`;
  return slug;
}

export async function addProduct(input: NewProductInput): Promise<Product> {
  const folderPath = await resolveFolder(input.folderPath);
  await refuseDuplicate(folderPath);
  const name = cleanName(input.name);
  const product: Product = {
    id: newId(), slug: await freeSlug(name), name, folderPath, siteUrl: optionalUrl(input.siteUrl, "site"), repoUrl: optionalUrl(input.repoUrl, "repo"),
    areas: ["growth", "development", "revenue"], iconAssetId: null, createdAt: Date.now(),
  };
  await saveProduct(product);
  return product;
}

/** The address keeps its old slug, so open tabs and links still work. */
export async function renameProduct(id: string, name: string): Promise<{ before: string }> {
  const product = await getProduct(id);
  if (!product) throw new UserError("This product no longer exists.");
  await saveProduct({ ...product, name: cleanName(name) });
  return { before: product.name };
}
