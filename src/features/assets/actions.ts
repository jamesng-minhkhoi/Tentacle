"use server";
import type { VersionPick } from "@/lib/asset-versions";
import type { Asset, Result } from "@/lib/types";
import { act, UserError } from "@/server/action";
import { addAssetVersion, listVersions, pickVersionForLanguage, relabelAssetVersion, removeAssetVersion, setPictureRemoved, undoAddAssetVersion, undoRelabelAssetVersion, undoRemoveAssetVersion, type AddedVersion, type RemovedVersion } from "@/server/assets";
import { newId } from "@/server/db";
import { getAsset, saveAsset, setAssetRemoved } from "@/server/db/create";
import { getProduct } from "@/server/db/products";
import { saveMedia } from "@/server/media";
import { readFolderImage, scanFolder } from "@/server/scan";
import { guessKind, isKind, nameFromFile } from "./labels";

const isText = (value: unknown, max: number): value is string => typeof value === "string" && value.trim().length > 0 && value.length <= max;

async function productOf(id: unknown) {
  const product = typeof id === "string" ? await getProduct(id) : null;
  if (!product) throw new UserError("That product isn't here anymore.");
  return product;
}

async function saveFile(productId: string, fileName: string, bytes: Buffer, source: string): Promise<string> {
  const media = await saveMedia(bytes);
  const asset: Asset = {
    id: newId(), productId, kind: guessKind(fileName, media.mime), name: nameFromFile(fileName), file: media.file, mime: media.mime,
    width: media.width, height: media.height, text: null, source, usedCount: 0, createdAt: Date.now(),
  };
  await saveAsset(asset);
  return asset.id;
}

/** One file per call, so one bad file never stops the others. */
export async function uploadAsset(productId: string, form: FormData): Promise<Result<string>> {
  return act(async () => {
    const product = await productOf(productId);
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) throw new UserError("That file is empty.");
    return saveFile(product.id, file.name, Buffer.from(await file.arrayBuffer()), "upload");
  });
}

export async function editAsset(id: string, name: string, kind: string): Promise<Result> {
  return act(async () => {
    const asset = typeof id === "string" ? await getAsset(id) : null;
    if (!asset) throw new UserError("That asset isn't here anymore.");
    if (!isText(name, 120)) throw new UserError("Give it a name, up to 120 characters.");
    if (!isKind(kind)) throw new UserError("Choose a kind from the list.");
    const swapsType = kind !== asset.kind && (!asset.file || kind === "quote" || kind === "moment");
    if (swapsType) throw new UserError("A picture can't become a quote, or a quote a picture.");
    await saveAsset({ ...asset, name: name.trim(), kind });
    return undefined;
  });
}

export async function setAssetsRemoved(ids: string[], removed: boolean): Promise<Result> {
  return act(async () => {
    if (!Array.isArray(ids) || ids.length > 200 || !ids.every((id) => typeof id === "string")) throw new UserError("Couldn't find those assets.");
    for (const id of ids) await setAssetRemoved(id, removed === true);
    return undefined;
  });
}

/** Runs after the page is on screen, to offer the logos and icons in the product's folder. */
export async function lookInFolder(productId: string): Promise<Result<{ added: number; images: string[] }>> {
  return act(async () => scanFolder(await productOf(productId)), { refresh: false });
}

export async function addFolderImage(productId: string, path: string): Promise<Result<string>> {
  return act(async () => {
    const product = await productOf(productId);
    if (!isText(path, 300)) throw new UserError("Choose a file from the list.");
    return saveFile(product.id, path, await readFolderImage(product, path), `file ${path}`);
  });
}

export async function listAssetVersionsAction(assetId: string): Promise<Result<Asset[]>> {
  return act(async () => listVersions(isText(assetId, 200) ? assetId : ""), { refresh: false });
}

export async function addAssetVersionAction(rootId: string, form: FormData, explicitLanguage?: string | null): Promise<Result<AddedVersion>> {
  return act(async () => {
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) throw new UserError("That file is empty.");
    return addAssetVersion(rootId, file.name, Buffer.from(await file.arrayBuffer()), explicitLanguage);
  });
}

export async function undoAddAssetVersionAction(addedId: string, replacedId: string | null, previousRootId: string | null): Promise<Result> {
  return act(async () => { await undoAddAssetVersion(addedId, replacedId, previousRootId); return undefined; });
}

export async function relabelAssetVersionAction(id: string, language: string | null): Promise<Result<{ asset: Asset; replacedId: string | null; previousLanguage: string | null }>> {
  return act(async () => relabelAssetVersion(id, language));
}

export async function undoRelabelAssetVersionAction(id: string, previousLanguage: string | null, replacedId: string | null): Promise<Result> {
  return act(async () => { await undoRelabelAssetVersion(id, previousLanguage, replacedId); return undefined; });
}

export async function removeAssetVersionAction(id: string): Promise<Result<RemovedVersion>> {
  return act(async () => removeAssetVersion(id));
}

export async function undoRemoveAssetVersionAction(info: RemovedVersion): Promise<Result> {
  return act(async () => { await undoRemoveAssetVersion(info); return undefined; });
}

export async function setPictureRemovedAction(id: string, removed: boolean): Promise<Result<string[]>> {
  return act(async () => setPictureRemoved(id, removed === true));
}

export async function pickAssetVersionAction(productId: string, idOrFile: string, language: string): Promise<Result<VersionPick | null>> {
  return act(async () => pickVersionForLanguage((await productOf(productId)).id, idOrFile, language), { refresh: false });
}
