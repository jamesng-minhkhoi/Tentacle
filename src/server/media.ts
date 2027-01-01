import "server-only";
import { readFile, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import type { MediaItem } from "@/lib/types";
import { UserError } from "./action";
import { newId } from "./db";
import { mediaDir } from "./paths";

const types: Record<string, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp", mp4: "video/mp4", mov: "video/quicktime" };

export function sniff(b: Buffer): string | null {
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (b[0] === 0xff && b[1] === 0xd8) return "jpg";
  if (b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") return "webp";
  if (b.toString("latin1", 4, 8) === "ftyp") return b.toString("latin1", 8, 12) === "qt  " ? "mov" : "mp4";
  return null;
}

function jpegSize(b: Buffer) {
  for (let i = 2; i + 9 < b.length; ) {
    if (b[i] !== 0xff) { i++; continue; }
    const marker = b[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  return { width: 0, height: 0 };
}

function webpSize(b: Buffer) {
  const kind = b.toString("latin1", 12, 16);
  if (kind === "VP8X") return { width: b.readUIntLE(24, 3) + 1, height: b.readUIntLE(27, 3) + 1 };
  if (kind === "VP8L") { const v = b.readUInt32LE(21); return { width: (v & 0x3fff) + 1, height: ((v >> 14) & 0x3fff) + 1 }; }
  return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
}

function sizeOf(ext: string, b: Buffer) {
  if (ext === "png") return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  if (ext === "jpg") return jpegSize(b);
  if (ext === "webp") return webpSize(b);
  return { width: 0, height: 0 };
}

/** Trusts the bytes, not the file name. Width and height are 0 for video. */
export async function saveMedia(bytes: Buffer): Promise<MediaItem> {
  const ext = bytes.length > 32 ? sniff(bytes) : null;
  if (!ext) throw new UserError("That file type isn't supported. Use PNG, JPG, WebP, MP4 or MOV.");
  const file = `${newId()}.${ext}`;
  await writeFile(/*turbopackIgnore: true*/ join(mediaDir(), file), bytes, { mode: 0o600 });
  return { file, mime: types[ext], ...sizeOf(ext, bytes) };
}

export async function readMedia(file: string): Promise<{ bytes: Buffer; mime: string } | null> {
  const mime = types[file.split(".").pop() ?? ""];
  if (!mime || basename(file) !== file) return null;
  try {
    return { bytes: await readFile(join(mediaDir(), file)), mime };
  } catch {
    return null;
  }
}
