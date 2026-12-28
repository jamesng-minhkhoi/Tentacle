"use client";
import { useRouter } from "next/navigation";
import { startTransition, useEffect, useOptimistic, useState } from "react";
import { toast } from "@/components/ui";
import { assetCards, rootIdOf } from "@/lib/asset-versions";
import type { Asset, AssetKind, Result } from "@/lib/types";
import {
  addAssetVersionAction, addFolderImage, editAsset, lookInFolder, relabelAssetVersionAction,
  removeAssetVersionAction, setAssetsRemoved, setPictureRemovedAction, undoAddAssetVersionAction,
  undoRelabelAssetVersionAction, undoRemoveAssetVersionAction, uploadAsset,
} from "./actions";

const maxBytes = 60 * 1024 * 1024;
type Change =
  | { kind: "patch"; id: string; patch: Partial<Asset> }
  | { kind: "remove"; id: string }
  | { kind: "removePicture"; rootId: string };

const apply = (list: Asset[], change: Change): Asset[] => {
  if (change.kind === "patch") return list.map((a) => (a.id === change.id ? { ...a, ...change.patch } : a));
  if (change.kind === "remove") return list.filter((a) => a.id !== change.id);
  return list.filter((a) => a.id !== change.rootId && a.versionOf !== change.rootId);
};

/** The network itself can fail too, not only the action. */
async function settle<T>(work: Promise<Result<T>>): Promise<Result<T>> {
  try { return await work; } catch { return { ok: false, error: "Couldn’t reach Tentacle. Check that it’s still running, then try again." }; }
}

const formOf = (file: File) => { const form = new FormData(); form.set("file", file); return form; };

export function useAssets(productId: string, saved: Asset[]) {
  const router = useRouter();
  const [rawAssets, change] = useOptimistic(saved, apply);
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(0);
  const [versionBusy, setVersionBusy] = useState(0);
  const [uncertainNote, setUncertainNote] = useState<string | null>(null);
  const cards = assetCards(rawAssets);

  useEffect(() => {
    let current = true;
    void settle(lookInFolder(productId)).then((result) => {
      if (!current || !result.ok) return;
      setImages(result.data.images);
      if (result.data.added > 0) router.refresh();
    });
    return () => { current = false; };
  }, [productId, router]);

  const restore = (ids: string[], removed: boolean) => startTransition(async () => {
    const result = await settle(setAssetsRemoved(ids, removed));
    if (!result.ok) toast.error("Couldn’t undo that", result.error);
    else router.refresh();
  });

  const upload = async (files: File[]) => {
    const ids: string[] = [];
    setUploading((n) => n + files.length);
    for (const file of files) {
      const result: Result<string> = file.size > maxBytes
        ? { ok: false, error: "It’s over 60 MB. Use a smaller file." }
        : await settle(uploadAsset(productId, formOf(file)));
      if (result.ok) ids.push(result.data);
      else toast.error(`Couldn’t add ${file.name}`, result.error);
      setUploading((n) => n - 1);
    }
    if (ids.length) {
      toast.undo({ title: ids.length === 1 ? "Added 1 file" : `Added ${ids.length} files`, onUndo: () => restore(ids, true) });
      router.refresh();
    }
  };

  const addVersions = async (rootId: string, files: File[], explicitLanguage?: string) => {
    setUncertainNote(null);
    setVersionBusy((n) => n + files.length);
    let unknownCount = 0;
    const added: { addedId: string; replacedId: string | null; previousRootId: string | null }[] = [];
    for (const file of files) {
      if (file.size > maxBytes) {
        toast.error(`Couldn’t add ${file.name}`, "It’s over 60 MB. Use a smaller file.");
        setVersionBusy((n) => n - 1);
        continue;
      }
      const result = await settle(addAssetVersionAction(rootId, formOf(file), explicitLanguage));
      if (!result.ok) toast.error(`Couldn’t add ${file.name}`, result.error);
      else {
        added.push({ addedId: result.data.asset.id, replacedId: result.data.replacedId, previousRootId: result.data.previousRootId });
        if (result.data.uncertain) unknownCount++;
      }
      setVersionBusy((n) => n - 1);
    }
    if (unknownCount > 0) {
      setUncertainNote(unknownCount === 1
        ? "Couldn’t tell the language of 1 screenshot. Click it to pick the language."
        : `Couldn’t tell the language of ${unknownCount} screenshots. Click each one to pick the language.`);
    }
    if (added.length) {
      toast.undo({
        title: added.length === 1 ? "Added 1 version" : `Added ${added.length} versions`,
        onUndo: () => startTransition(async () => {
          for (const item of [...added].reverse()) {
            const undo = await settle(undoAddAssetVersionAction(item.addedId, item.replacedId, item.previousRootId));
            if (!undo.ok) return toast.error("Couldn’t undo that", undo.error);
          }
          router.refresh();
        }),
      });
      router.refresh();
    }
  };

  const relabelVersion = (asset: Asset, language: string | null) => startTransition(async () => {
    setUncertainNote(null);
    change({ kind: "patch", id: asset.id, patch: { language } });
    const result = await settle(relabelAssetVersionAction(asset.id, language));
    if (!result.ok) return toast.error("Couldn’t change language", result.error);
    const { replacedId, previousLanguage } = result.data;
    toast.undo({
      title: "Changed picture language",
      onUndo: () => startTransition(async () => {
        const undo = await settle(undoRelabelAssetVersionAction(asset.id, previousLanguage, replacedId));
        if (!undo.ok) return toast.error("Couldn’t undo that", undo.error);
        router.refresh();
      }),
    });
    router.refresh();
  });

  const removeVersion = (asset: Asset) => startTransition(async () => {
    change({ kind: "remove", id: asset.id });
    const result = await settle(removeAssetVersionAction(asset.id));
    if (!result.ok) return toast.error("Couldn’t remove version", result.error);
    toast.undo({
      title: "Removed version",
      description: asset.name,
      onUndo: () => startTransition(async () => {
        const undo = await settle(undoRemoveAssetVersionAction(result.data));
        if (!undo.ok) toast.error("Couldn’t undo that", undo.error);
        else router.refresh();
      }),
    });
    router.refresh();
  });

  const takeImage = async (path: string) => {
    const result = await settle(addFolderImage(productId, path));
    if (!result.ok) return toast.error(`Couldn’t add ${path}`, result.error);
    setImages((list) => list.filter((p) => p !== path));
    toast.undo({ title: "Added from your folder", description: path, onUndo: () => restore([result.data], true) });
    router.refresh();
  };

  const edit = (asset: Asset, name: string, kind: AssetKind, undoable = true) => startTransition(async () => {
    change({ kind: "patch", id: asset.id, patch: { name, kind } });
    const result = await settle(editAsset(asset.id, name, kind));
    if (!result.ok) toast.error("Couldn’t save that", result.error);
    else if (undoable) toast.undo({ title: "Changed", description: name, onUndo: () => edit({ ...asset, name, kind }, asset.name, asset.kind, false) });
    router.refresh();
  });

  const remove = (asset: Asset) => startTransition(async () => {
    const rootId = rootIdOf(asset);
    change({ kind: "removePicture", rootId });
    const result = await settle(setPictureRemovedAction(rootId, true));
    if (!result.ok) toast.error("Couldn’t remove that", result.error);
    else toast.undo({ title: "Removed", description: asset.name, onUndo: () => restore(result.data, false) });
    router.refresh();
  });

  return {
    cards, rawAssets, images, uploading, versionBusy, uncertainNote, clearUncertain: () => setUncertainNote(null),
    upload, addVersions, relabelVersion, removeVersion, takeImage, edit, remove,
  };
}
