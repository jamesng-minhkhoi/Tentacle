import "server-only";
import { createHash } from "node:crypto";
import { access, readdir, readFile, realpath, rename, stat, writeFile } from "node:fs/promises";
import { join, sep } from "node:path";
import sharp from "sharp";
import { fileIcon, parseIcon, type FoundIcons, type IconChoice } from "@/lib/product-icon";
import { UserError } from "./action";
import { newId } from "./db";
import { getProduct, listProducts, setFoundIcon, setProductIcon } from "./db/products";
import { mediaDir } from "./paths";

const side = 256;
const maxBytes = 20 * 1024 * 1024;
const maxPictures = 6;
/** The icons `create-expo-app` puts in every new project, by their bytes. Next.js ships only .ico and .svg, which are never read. */
const placeholders = new Set([
  "119462bb78eb240a65c869fc067ee599639b3cb5a41953f25c07b17d2a8c7e0f",
  "24272cdaeff82cc5facdaccd982a6f05b60c4504704bbf94c19a6388659880bb",
  "a4e030697a7571b3e95d31860e4da55d2f98e5e861e2b55e414f45a8556828ba",
]);
const siteIcons = [
  ["src/app/icon", "Website icon"], ["app/icon", "Website icon"], ["public/app-icon", "App icon"], ["public/icon", "Website icon"],
  ["src/app/apple-icon", "Home screen icon"], ["app/apple-icon", "Home screen icon"], ["public/apple-touch-icon", "Home screen icon"],
];
type Candidate = { path: string; label: string };

/** Only a real file inside the folder. Anything else counts as missing. */
async function readBytes(folder: string, name: string): Promise<Buffer | null> {
  try {
    const path = await realpath(/*turbopackIgnore: true*/ join(folder, name));
    const info = await stat(/*turbopackIgnore: true*/ path);
    if (!path.startsWith(folder + sep) || !info.isFile() || info.size > maxBytes) return null;
    return await readFile(/*turbopackIgnore: true*/ path);
  } catch { return null; }
}

const record = (value: unknown): Record<string, unknown> => (value && typeof value === "object" ? value as Record<string, unknown> : {});

/** The iPhone icon first, since it is drawn to fill its square. */
async function appIcons(folder: string, dir: string): Promise<Candidate[]> {
  let config: Record<string, unknown>;
  try { config = record(JSON.parse(String(await readBytes(folder, join(dir, "app.json"))))); } catch { return []; }
  const expo = record(config.expo ?? config);
  const ios = record(expo.ios).icon;
  const named: [unknown, string][] = typeof ios === "string" ? [[ios, "App icon"]] : [[record(ios).light, "App icon"], [record(ios).dark, "App icon, dark"]];
  const found = named.some(([path]) => typeof path === "string") ? named : [[expo.icon, "App icon"] as [unknown, string]];
  return found.flatMap(([path, label]) => (typeof path === "string" ? [{ path: join(dir, path), label }] : []));
}

async function candidates(folder: string): Promise<Candidate[]> {
  const apps = await readdir(/*turbopackIgnore: true*/ join(folder, "apps"), { withFileTypes: true }).catch(() => []);
  const dirs = ["", "mobile", "web", ...apps.filter((e) => e.isDirectory()).slice(0, 10).map((e) => `apps/${e.name}`)];
  const mobile = (await Promise.all(dirs.map((dir) => appIcons(folder, dir)))).flat();
  const site = dirs.flatMap((dir) => siteIcons.flatMap(([path, label]) => ["png", "jpg", "webp"].map((ext) => ({ path: `${dir ? `${dir}/` : ""}${path}.${ext}`, label }))));
  return [...mobile, ...site];
}

/** One flat color, or nothing at all. */
async function isBlank(bytes: Buffer) {
  const { channels } = await sharp(bytes).resize(32, 32, { fit: "cover" }).stats();
  return channels.every((c) => c.stdev < 2);
}

/** A square copy in Tentacle's own folder. Its name comes from the picture, so the same one is kept once. */
async function keep(bytes: Buffer): Promise<string> {
  const file = `icon-${createHash("sha256").update(bytes).digest("hex").slice(0, 32)}.png`;
  const path = join(mediaDir(), file);
  if (await access(/*turbopackIgnore: true*/ path).then(() => true, () => false)) return fileIcon(file);
  const square = await sharp(bytes).autoOrient().resize(side, side, { fit: "cover" }).png().toBuffer();
  const part = `${path}.${newId()}`;
  await writeFile(/*turbopackIgnore: true*/ part, square, { mode: 0o600 });
  await rename(/*turbopackIgnore: true*/ part, /*turbopackIgnore: true*/ path);
  return fileIcon(file);
}

/** Looks for app and website icons. Reads only; nothing in the folder is changed. */
export async function findIcons(folderPath: string): Promise<FoundIcons> {
  const pictures: IconChoice[] = [];
  let skipped: FoundIcons["skipped"] = null;
  const folder = await realpath(/*turbopackIgnore: true*/ folderPath).catch(() => null);
  if (!folder) return { pictures, skipped };
  for (const { path, label } of await candidates(folder)) {
    if (pictures.length === maxPictures) break;
    const bytes = await readBytes(folder, path);
    if (!bytes) continue;
    if (placeholders.has(createHash("sha256").update(bytes).digest("hex"))) { skipped ??= "placeholder"; continue; }
    try {
      if (await isBlank(bytes)) { skipped ??= "blank"; continue; }
      const value = await keep(bytes);
      if (!pictures.some((p) => p.value === value)) pictures.push({ value, label });
    } catch { /* A broken file is the same as no file. */ }
  }
  return { pictures, skipped };
}

/** For products without an icon. One the owner chose, the letter included, is never replaced. */
export async function giveIcons() {
  for (const product of await listProducts()) {
    if (product.icon !== null) continue;
    const [first] = (await findIcons(product.folderPath)).pictures;
    if (first) await setFoundIcon(product.id, first.value);
  }
}

async function mustExist(id: string) {
  if (!(await getProduct(id))) throw new UserError("This product no longer exists.");
}

/** Null puts back "nothing chosen", for Undo. */
export async function changeIcon(id: string, value: string | null) {
  await mustExist(id);
  const look = value === null ? {} : parseIcon(value);
  const gone = look?.file && !(await access(/*turbopackIgnore: true*/ join(mediaDir(), look.file)).then(() => true, () => false));
  if (!look || gone) throw new UserError("That icon isn't here anymore. Pick another one.");
  await setProductIcon(id, value);
}

const kindOf = (name: string) => {
  const ext = /\.([a-z0-9]{2,5})$/i.exec(name)?.[1].toUpperCase();
  return ext && !["PNG", "JPG", "JPEG", "WEBP"].includes(ext) ? `That file is ${/^[AEFILMNOSX]/.test(ext) ? "an" : "a"} ${ext}.` : "That file can't be opened as a picture.";
};

/** Trusts the bytes, not the file name. The icon stays as it was when the picture can't be used. */
export async function addIcon(id: string, name: string, bytes: Buffer): Promise<string> {
  await mustExist(id);
  if (bytes.length > maxBytes) throw new UserError("That picture is over 20 MB. Use a smaller one.");
  let value: string;
  try {
    const { format } = await sharp(bytes).metadata();
    if (!["png", "jpeg", "webp"].includes(format ?? "")) throw new Error(format);
    value = await keep(bytes);
  } catch { throw new UserError(`${kindOf(name)} Use a PNG, JPG or WebP.`); }
  await setProductIcon(id, value);
  return value;
}
