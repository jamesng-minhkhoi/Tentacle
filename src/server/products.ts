import "server-only";
import { open, realpath, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, isAbsolute, join, sep } from "node:path";
import { activeLanguage, languageCode, productLanguages } from "@/lib/languages";
import { moduleIds } from "@/lib/modules";
import { plainUrl, readmeName, readmeSite, repoFrom, slugify, title } from "@/lib/product-folder";
import { repoName } from "@/lib/repo";
import type { Module, Product } from "@/lib/types";
import { UserError } from "./action";
import { all, newId } from "./db";
import { getProduct, listProducts, saveProduct, setProductDetail, setProductLanguage, setProductLanguages, setProductModules, type ProductDetail } from "./db/products";
import { findIcons } from "./icons";
import { forgetFound } from "./search/saved";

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

async function refuseDuplicate(folderPath: string, except?: string) {
  const same = (await listProducts()).find((p) => p.folderPath === folderPath && p.id !== except);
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

/** Starts with what the folder shows is there. Every module can be switched later in the product's settings. */
async function modulesFor(folderPath: string, siteUrl: string | null, repoUrl: string | null): Promise<Module[]> {
  const app = (await Promise.all(["app.json", "app.config.ts", "app.config.js", "pubspec.yaml"].map((f) => readInside(folderPath, f)))).some(Boolean);
  const here: Record<Module, boolean> = { posts: true, website: siteUrl !== null, mobile: app, development: repoUrl !== null, revenue: true };
  return moduleIds.filter((m) => here[m]);
}

export async function addProduct(input: NewProductInput): Promise<Product> {
  const folderPath = await resolveFolder(input.folderPath);
  await refuseDuplicate(folderPath);
  const name = cleanName(input.name);
  const [siteUrl, repoUrl] = [optionalUrl(input.siteUrl, "site"), optionalUrl(input.repoUrl, "repo")];
  const product: Product = {
    id: newId(), slug: await freeSlug(name), name, folderPath, siteUrl, repoUrl, modules: await modulesFor(folderPath, siteUrl, repoUrl),
    icon: (await findIcons(folderPath)).pictures[0]?.value ?? null, createdAt: Date.now(),
  };
  await saveProduct(product);
  return product;
}

/** A GitHub repo as people write it: "me/app", "github.com/me/app" or the whole address. */
function repoAddress(value: string) {
  if (!value.trim()) return null;
  const name = repoName(value.trim().replace(/^(?:github\.com\/)?(?=[\w-]+\/[\w.-]+$)/i, "https://github.com/")) ?? repoName(`https://${value.trim()}`);
  if (!name) throw new UserError("Enter a GitHub repo, like github.com/me/app.");
  return `https://github.com/${name}`;
}

const siteAddress = (value: string) => {
  const typed = value.trim();
  const url = typed && !/^https?:\/\//i.test(typed) ? `https://${typed}` : typed;
  if (url && !/^https?:\/\/[^/\s]+\.[^/\s]+/i.test(url)) throw new UserError("Enter the website's address, like example.com.");
  return optionalUrl(url, "website");
};

function cleanAppleCampaign(value: string) {
  const digits = value.trim();
  if (!digits) return null;
  if (!/^\d{1,15}$/.test(digits)) throw new UserError("The App Store provider number (pt) uses digits only.");
  return digits;
}

const clean: Record<ProductDetail, (value: string, id: string) => string | null | Promise<string | null>> = {
  name: cleanName, siteUrl: siteAddress, repoUrl: repoAddress, appleCampaign: cleanAppleCampaign,
  folderPath: async (value, id) => { const folder = await resolveFolder(value); await refuseDuplicate(folder, id); return folder; },
};

/** Changes one detail and returns both values, for Undo. The address keeps its old slug, so open tabs and links still work. */
export async function changeDetail(id: string, detail: ProductDetail, value: string): Promise<{ before: string; after: string }> {
  const product = await getProduct(id);
  if (!product) throw new UserError("This product no longer exists.");
  const before = product[detail] ?? "";
  const after = await clean[detail](value, id) ?? "";
  if (after === before) return { before, after };
  await setProductDetail(id, detail, after || null);
  if (detail === "siteUrl" || detail === "folderPath") await forgetFound(id, detail === "siteUrl");
  return { before, after };
}

function mustLanguage(raw: string): string {
  const code = languageCode(raw);
  if (!code) throw new UserError(`“${raw}” isn't a language code. Try en, vi, ja or pt-BR.`);
  return code;
}

export async function addProductLanguage(id: string, raw: string): Promise<string[]> {
  const product = await getProduct(id);
  if (!product) throw new UserError("This product no longer exists.");
  const code = mustLanguage(raw);
  const current = productLanguages(product);
  const next = current.includes(code) ? current : [...current, code];
  await setProductLanguages(id, next);
  return next;
}

export async function removeProductLanguage(id: string, raw: string): Promise<{ languages: string[]; current: string }> {
  const product = await getProduct(id);
  if (!product) throw new UserError("This product no longer exists.");
  const code = mustLanguage(raw);
  const list = productLanguages(product);
  if (!list.includes(code)) return { languages: list, current: activeLanguage(product) };
  if (list.length <= 1) throw new UserError("Keep at least one language.");
  const next = list.filter((l) => l !== code);
  await setProductLanguages(id, next);
  const current = product.language === code ? next[0] : activeLanguage({ languages: next, language: product.language });
  if (product.language === code) await setProductLanguage(id, current);
  return { languages: next, current };
}

export async function selectProductLanguage(id: string, raw: string, { addIfMissing = false } = {}): Promise<string> {
  const product = await getProduct(id);
  if (!product) throw new UserError("This product no longer exists.");
  const code = mustLanguage(raw);
  const list = productLanguages(product);
  if (!list.includes(code)) {
    if (!addIfMissing) throw new UserError(`Add ${code} first: tentacle languages ${product.slug} --add ${code}`);
    await setProductLanguages(id, [...list, code]);
  }
  await setProductLanguage(id, code);
  return code;
}

/** Off hides the module and stops its reads. Its keys, numbers and posts stay. */
export async function setModule(id: string, module: Module, on: boolean) {
  const product = await getProduct(id);
  if (!product) throw new UserError("This product no longer exists.");
  await setProductModules(id, moduleIds.filter((m) => (m === module ? on : product.modules.includes(m))));
}
