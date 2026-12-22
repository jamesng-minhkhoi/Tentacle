import "server-only";
import { stat } from "node:fs/promises";
import { basename, join } from "node:path";
import { checkPost, type PostMedia } from "@/lib/threads-limits";
import type { Channel, Draft, MediaItem } from "@/lib/types";
import { UserError } from "@/server/action";
import { mediaDir } from "@/server/paths";
import { listProductChannels, getProduct } from "@/server/db/products";

const mimes: Record<string, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp", mp4: "video/mp4", mov: "video/quicktime" };
const bad = () => new UserError("That didn't look right. Reload the page and try again.");

export function readId(value: unknown): string {
  if (typeof value !== "string" || !/^[\w-]{1,100}$/.test(value)) throw bad();
  return value;
}

export function readText(value: unknown): string {
  if (typeof value !== "string" || value.length > 20_000) throw new UserError("That text is too long.");
  return value;
}

export function readTime(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new UserError("Pick a date and time.");
  if (value <= Date.now()) throw new UserError("Pick a time that hasn't passed yet.");
  return value;
}

/** Size on disk, or null when the file is gone. */
async function fileSize(file: string) {
  try { return (await stat(join(mediaDir(), file))).size; } catch { return null; }
}

export const withSizes = (media: MediaItem[]): Promise<PostMedia[]> =>
  Promise.all(media.map(async (m) => ({ ...m, bytes: (await fileSize(m.file)) ?? undefined })));

const side = (value: unknown) => (typeof value === "number" && value >= 0 && value < 100_000 ? Math.round(value) : 0);

/** Only files already in the media folder. The type comes from the stored name, not from the request. */
export async function readMediaList(value: unknown): Promise<MediaItem[]> {
  if (!Array.isArray(value) || value.length > 20) throw new UserError("A post can hold up to 20 files.");
  return Promise.all(value.map(async (raw: unknown) => {
    const item = (raw ?? {}) as Partial<MediaItem>;
    const file = typeof item.file === "string" ? item.file : "";
    const mime = mimes[file.split(".").pop() ?? ""];
    if (!mime || basename(file) !== file || (await fileSize(file)) === null) throw new UserError("One of the files is missing. Remove it and add it again.");
    return { file, mime, width: side(item.width), height: side(item.height), ...(typeof item.alt === "string" && { alt: item.alt.slice(0, 1000) }) };
  }));
}

export async function readChannels(value: unknown, productId: string): Promise<string[]> {
  if (!Array.isArray(value)) throw bad();
  const mine = (await listProductChannels(productId)).map((c) => c.id);
  return mine.filter((id) => value.includes(id));
}

export async function readProductId(value: unknown) {
  const product = await getProduct(readId(value));
  if (!product) throw new UserError("This product no longer exists.");
  return product.id;
}

/** Same rules as the form, checked again on what is really saved. */
export async function assertPostable(post: Pick<Draft, "caption" | "media">, channels: Channel[]) {
  if (!channels.length) throw new UserError("Pick at least one channel.");
  if (!post.caption.trim() && !post.media.length) throw new UserError("Write something or add a picture first.");
  const media = await withSizes(post.media);
  for (const channel of channels) {
    const [problem] = checkPost(channel.service, post.caption, media);
    if (problem) throw new UserError(problem.text);
  }
}
