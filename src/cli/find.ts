import { resolve } from "node:path";
import { readFile } from "node:fs/promises";
import { canThread } from "@/lib/thread";
import { serviceLabel } from "@/lib/threads-limits";
import type { Channel, Product } from "@/lib/types";
import { wallTime } from "@/lib/when";
import { UserError } from "@/server/action";
import { channelLabelOf } from "@/server/batches";
import { all, type Row } from "@/server/db";
import { listProducts } from "@/server/db/products";

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export async function findProduct(value: string | undefined): Promise<Product> {
  const products = await listProducts();
  const names = products.map((p) => p.slug).join(", ") || "none yet, add one in Tentacle";
  if (!value) throw new UserError(`Name a product: ${names}.`);
  const found = products.find((p) => same(p.slug, value) || same(p.name, value));
  if (!found) throw new UserError(`There is no product called “${value}”. Products: ${names}.`);
  return found;
}

/** One row by its ID or the first few characters of it. `where` must be written here in the code, never typed by anyone. */
export async function findRow(table: "draft" | "memory_item" | "asset", where: string, productId: string, id: string): Promise<Row | null> {
  if (id.length < 4) throw new UserError("Give at least 4 characters of the ID.");
  const rows = await all(`SELECT * FROM ${table} WHERE product_id = ? AND ${where} AND substr(id, 1, ?) = ? LIMIT 2`, [productId, id.length, id]);
  if (rows.length > 1) throw new UserError(`More than one ID starts with “${id}”. Give more of it.`);
  return rows[0] ?? null;
}

export async function findDraftId(productId: string, id: string, { removed = false } = {}): Promise<string> {
  const row = await findRow("draft", removed ? "removed_at IS NOT NULL" : "removed_at IS NULL", productId, id);
  if (!row) throw new UserError(removed ? `No removed draft has the ID “${id}”.` : `No draft has the ID “${id}”. See them with: tentacle drafts <product>`);
  return String(row.id);
}

const matches = (c: Channel, value: string) =>
  [c.id, c.service, serviceLabel(c.service), c.name, c.displayName, channelLabelOf(c)].some((name) => same(name, value));

/** Channels by service or account name. Without any, the product's Threads channel, or else its first one. */
export function pickChannels(channels: Channel[], wanted: string[]): Channel[] {
  const names = channels.map(channelLabelOf).join(", ") || "none, assign one in the product's Settings";
  if (!wanted.length) {
    const usable = channels.filter((c) => !c.disconnected);
    return [usable.find((c) => c.service === "threads") ?? usable[0]].filter((c) => c !== undefined);
  }
  const found = wanted.flatMap((value) => {
    const hits = channels.filter((c) => matches(c, value));
    if (!hits.length) throw new UserError(`This product has no channel called “${value}”. Channels: ${names}.`);
    return hits;
  });
  return [...new Set(found)];
}

export const cannotThread = (channels: Channel[]) => channels.filter((c) => !canThread(c.service)).map((c) => c.id);

/** The folder the person typed the command in. The installed command itself runs from Tentacle's own folder. */
export const fromHere = (path: string) => resolve(process.env.TENTACLE_CWD ?? process.cwd(), path);

export async function readBytes(path: string): Promise<Buffer> {
  try { return await readFile(fromHere(path)); } catch { throw new UserError(`Couldn't open ${path}.`); }
}

async function readStdin() {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

/** Words from `--text`, from a file, or piped in with `--file -`. */
export async function readWords(text: string | undefined, file: string | undefined): Promise<string | null> {
  if (text !== undefined && file !== undefined) throw new UserError("Use --text or --file, not both.");
  if (file === "-") return readStdin();
  return file === undefined ? text ?? null : (await readBytes(file)).toString("utf8");
}

/** "2027-01-31T18:30" on this Mac's clock. Refuses a time that the clocks skip. */
export function readClock(value: string): number {
  const at = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}$/.test(value) ? new Date(value.replace(" ", "T")).getTime() : NaN;
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  if (Number.isNaN(at) || new Date(wallTime(at, zone)).toISOString().slice(0, 16) !== value.replace(" ", "T")) {
    throw new UserError(`“${value}” isn't a time. Write it like 2027-01-31T18:30.`);
  }
  return at;
}
