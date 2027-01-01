import "server-only";
import { createHash } from "node:crypto";
import { unlink } from "node:fs/promises";
import { basename, join } from "node:path";
import { guessKind, nameFromFile } from "@/lib/asset-kinds";
import { mediaFromAsset } from "@/lib/asset-versions";
import type { Asset, AssetKind } from "@/lib/types";
import { UserError } from "./action";
import { all, db, newId } from "./db";
import { getAsset, insertAsset, toAsset } from "./db/create";
import { findRow } from "./db/find";
import { withLock } from "./lock";
import { saveMedia } from "./media";
import { mediaDir } from "./paths";
import { inputFiles, readAssetInput, readInput, stableId } from "./read-input";

const hash = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const locked = <T>(product: string, work: () => Promise<T>) =>
  withLock(`assets:${product}`, work, { wait: 30000, busy: "Another import is running." });

type Options = { kind?: AssetKind; language?: string | null };
async function makeAsset(productId: string, file: string, bytes: Buffer, source: string, id: string, options: Options): Promise<Asset> {
  const media = await saveMedia(bytes);
  return { id, productId, ...media, kind: options.kind ?? guessKind(file, media.mime), language: options.language ?? null,
    name: nameFromFile(file), text: null, source, usedCount: 0, createdAt: Date.now() };
}

export function saveFile(product: string, name: string, bytes: Buffer, source: string) {
  return locked(product, async () => {
    const asset = await makeAsset(product, name, bytes, source, newId(), {});
    await (await db()).execute(insertAsset(asset));
    return asset.id;
  });
}

export async function assetMedia(product: string, id: string) {
  if (!/^[\w-]{4,100}$/.test(id)) throw new UserError("Use at least four characters of an asset ID.");
  const row = await findRow("asset", "file IS NOT NULL AND removed_at IS NULL", product, id);
  const asset = row && toAsset(row);
  if (!asset?.file || !asset.mime) throw new UserError("Missing media.");
  return mediaFromAsset(asset);
}

async function planImport(product: string, paths: string[]) {
  const { files, skipped } = await inputFiles(paths);
  const known = new Map<string, { id: string; removed: boolean }>();
  const rows = await all("SELECT id,file,removed_at FROM asset WHERE product_id=? AND file IS NOT NULL ORDER BY removed_at IS NULL,id", [product]);
  for (const row of rows) {
    const file = String(row.file);
    if (basename(file) !== file) throw new UserError("Invalid stored file name.");
    const bytes = await readInput(join(mediaDir(), file), 64 * 1024 * 1024);
    known.set(hash(bytes), { id: String(row.id), removed: row.removed_at !== null });
  }
  const items = [];
  for (const path of files) {
    const digest = hash(await readAssetInput(path));
    const found = known.get(digest);
    const id = found?.id ?? stableId(product, digest);
    if (!found && await getAsset(id)) throw new UserError("Stored file changed. Check the asset before importing.");
    const status = found?.removed ? "removed-before" : found ? "duplicate" : "new";
    items.push({ path, id, status });
    if (!found) known.set(digest, { id, removed: false });
  }
  return { items, skipped };
}

export async function importAssets(product: string, paths: string[], options: Options, dry: boolean) {
  if (dry) return planImport(product, paths);
  return locked(product, async () => {
    const plan = await planImport(product, paths);
    const assets: Asset[] = [];
    try {
      for (const { path, id, status } of plan.items) {
        if (status !== "new") continue;
        const bytes = await readInput(path, 60 * 1024 * 1024);
        if (stableId(product, hash(bytes)) !== id) throw new UserError("File changed during import.");
        assets.push(await makeAsset(product, basename(path), bytes, "upload", id, options));
      }
      if (assets.length) await (await db()).batch(assets.map(insertAsset), "write");
      return plan;
    } catch (error) {
      for (const a of assets) if (a.file) await unlink(join(mediaDir(), a.file));
      throw error;
    }
  });
}

export function hideAssets(product: string, wanted: string[], removed: boolean) {
  return locked(product, async () => {
    if (!wanted.length || wanted.length > 200) throw new UserError("Give 1 to 200 asset IDs.");
    const ids = [];
    for (const id of wanted) {
      const row = await findRow("asset", removed ? "file IS NOT NULL AND removed_at IS NULL" : "file IS NOT NULL AND removed_at IS NOT NULL", product, id);
      if (!row) throw new UserError(`No matching file for ${id}.`);
      ids.push(String(row.id));
    }
    await (await db()).batch(ids.map(id => ({ sql: "UPDATE asset SET removed_at=? WHERE product_id=? AND id=?", args: [removed ? Date.now() : null, product, id] })), "write");
    return ids;
  });
}
