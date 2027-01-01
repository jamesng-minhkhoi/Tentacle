import "server-only";
import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { lstat, open, readdir, realpath } from "node:fs/promises";
import { basename, dirname, extname, join, resolve } from "node:path";
import sharp from "sharp";
import { UserError } from "./action";
import { sniff } from "./media";

export type Problem = { path: string; code: string; message: string };
export class InputError extends UserError {
  constructor(readonly issues: Problem[]) {
    super(issues.map(i => `${i.path}: ${i.message}`).join("\n"));
  }
}

export function stableId(product: string, key: string) {
  const hex = createHash("sha256").update(JSON.stringify([product, key])).digest("hex");
  return [hex.slice(0, 8), hex.slice(8, 12), "8" + hex.slice(13, 16), "a" + hex.slice(17, 20), hex.slice(20, 32)].join("-");
}

const reject = (path: string, code: string, message: string) => new InputError([{ path, code, message }]);
const mb = 1024 * 1024;
const supported = /\.(png|jpe?g|webp|mp4|mov)$/i;

async function checked(path: string) {
  const absolute = resolve(process.env.TENTACLE_CWD ?? process.cwd(), path);
  if (!path || absolute.split("/").some(p => p.startsWith(".")) || path.split("/").some(p => p.startsWith(".") && p !== "." && p !== "..")) {
    throw reject(path, "hidden", "Choose a visible path.");
  }
  const parent = dirname(absolute);
  const actual = await realpath(parent);
  // macOS exposes the system temporary directories through these aliases.
  if (actual !== parent && actual !== parent.replace(/^\/(tmp|var)(?=\/|$)/, "/private/$1")) throw reject(path, "link", "Choose a folder without links.");
  return join(actual, basename(absolute));
}

export async function readInput(path: string, limit = mb) {
  try {
    const file = await checked(path);
    const before = await lstat(file);
    if (!before.isFile()) throw reject(path, "file", "Choose a regular file without links.");
    const handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
      const stat = await handle.stat();
      if (stat.dev !== before.dev || stat.ino !== before.ino) throw reject(path, "changed", "File replaced before opening.");
      if (!stat.isFile() || !stat.size || stat.size > limit) throw reject(path, "size", `Choose a nonempty file up to ${limit / mb} MB.`);
      const bytes = Buffer.alloc(stat.size + 1);
      let offset = 0;
      while (offset < bytes.length) {
        const { bytesRead } = await handle.read(bytes, offset, bytes.length - offset);
        if (!bytesRead) break;
        offset += bytesRead;
      }
      if (offset !== stat.size) throw reject(path, "changed", "File changed during import.");
      return bytes.subarray(0, offset);
    } finally { await handle.close(); }
  } catch (error) {
    if (error instanceof InputError) throw error;
    throw reject(path, "read", "Could not open this file.");
  }
}

export async function inputFiles(paths: string[]) {
  const files: string[] = [], skipped: string[] = [];
  if (!paths.length) throw new UserError("Choose files or folders.");
  for (const path of paths) {
    try {
      const file = await checked(path);
      if ((await lstat(file)).isDirectory()) {
        for (const entry of (await readdir(file, { withFileTypes: true })).sort((a,b) => a.name.localeCompare(b.name))) {
          const use = entry.isFile() && !entry.name.startsWith(".") && supported.test(entry.name);
          (use ? files : skipped).push(join(path, entry.name));
        }
      } else files.push(path);
    } catch (error) {
      if (error instanceof InputError) throw error;
      throw reject(path, "read", "Could not open this path.");
    }
    if (files.length > 200) throw reject(path, "count", "Import up to 200 files.");
  }
  return { files, skipped };
}

function video(bytes: Buffer) {
  if (!/^(qt  |isom|iso[2-9]|mp4[12]|M4V |avc1|MSNV)$/.test(bytes.toString("latin1", 8, 12))) return false;
  let movie = false, data = false;
  for (let i = 0; i < bytes.length;) {
    if (i + 8 > bytes.length) return false;
    let size = bytes.readUInt32BE(i) || bytes.length - i;
    if (size === 1 && i + 16 <= bytes.length) size = Number(bytes.readBigUInt64BE(i + 8));
    if (size < 8 || i + size > bytes.length) return false;
    const box = bytes.toString("latin1", i + 4, i + 8);
    if (box === "moov" && bytes.subarray(i, i + size).includes("vide")) movie = true;
    if (box === "mdat" && size > 8) data = true;
    i += size;
  }
  return movie && data;
}

export async function readAssetInput(path: string) {
  if (!supported.test(path)) throw reject(path, "type", "Choose PNG, JPEG, WebP, MP4 or MOV.");
  const ext = extname(path).slice(1).toLowerCase().replace("jpeg", "jpg");
  const clip = ext === "mp4" || ext === "mov";
  const bytes = await readInput(path, (clip ? 60 : 20) * mb);
  if (bytes.length <= 32 || sniff(bytes) !== ext || (clip && !video(bytes))) throw reject(path, "type", "Contents do not match the file type.");
  if (!clip) {
    try {
      await sharp(bytes, { animated: true, failOn: "warning", limitInputPixels: 64_000_000 }).resize(1, 1).raw().toBuffer();
    } catch { throw reject(path, "decode", "Could not decode this picture."); }
  }
  return bytes;
}
