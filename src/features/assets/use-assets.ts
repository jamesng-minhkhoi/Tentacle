"use client";
import { useRouter } from "next/navigation";
import { startTransition, useEffect, useOptimistic, useState } from "react";
import { toast } from "@/components/ui";
import type { AssetKind, Result } from "@/lib/types";
import { addFolderImage, addQuote, editAsset, lookInFolder, setAssetsRemoved, uploadAsset } from "./actions";
import { kindLabels, type AssetView } from "./labels";

const maxBytes = 60 * 1024 * 1024;
type Change = { id: string; patch: Partial<AssetView> | null };
const apply = (list: AssetView[], { id, patch }: Change) => (patch ? list.map((a) => (a.id === id ? { ...a, ...patch } : a)) : list.filter((a) => a.id !== id));

/** The network itself can fail too, not only the action. */
async function settle<T>(work: Promise<Result<T>>): Promise<Result<T>> {
  try { return await work; } catch { return { ok: false, error: "Couldn't reach Tentacle. Check that it's still running, then try again." }; }
}

export function useAssets(productId: string, saved: AssetView[]) {
  const router = useRouter();
  const [assets, change] = useOptimistic(saved, apply);
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(0);

  useEffect(() => {
    let current = true;
    void settle(lookInFolder(productId)).then((result) => {
      if (!current || !result.ok) return; // Extra help only: when it fails the page is still complete.
      setImages(result.data.images);
      if (result.data.added > 0) router.refresh();
    });
    return () => { current = false; };
  }, [productId, router]);

  const restore = (ids: string[], removed: boolean) => startTransition(async () => {
    const result = await settle(setAssetsRemoved(ids, removed));
    if (!result.ok) toast.error("Couldn't undo that", result.error);
  });

  const upload = async (files: File[]) => {
    const ids: string[] = [];
    setUploading((n) => n + files.length);
    for (const file of files) {
      const form = new FormData();
      form.set("file", file);
      const result: Result<string> = file.size > maxBytes ? { ok: false, error: "It's over 60 MB. Use a smaller file." } : await settle(uploadAsset(productId, form));
      if (result.ok) ids.push(result.data);
      else toast.error(`Couldn't add ${file.name}`, result.error);
      setUploading((n) => n - 1);
    }
    if (ids.length) toast.undo({ title: ids.length === 1 ? "Added 1 file" : `Added ${ids.length} files`, onUndo: () => restore(ids, true) });
  };

  const saveQuote = async (text: string) => {
    const result = await settle(addQuote(productId, text));
    if (result.ok) toast.undo({ title: "Quote saved", onUndo: () => restore([result.data], true) });
    else toast.error("Couldn't save the quote", result.error);
    return result.ok;
  };

  const takeImage = async (path: string) => {
    const result = await settle(addFolderImage(productId, path));
    if (!result.ok) return toast.error(`Couldn't add ${path}`, result.error);
    setImages((list) => list.filter((p) => p !== path));
    toast.undo({ title: "Added from your folder", description: path, onUndo: () => restore([result.data], true) });
  };

  const edit = (asset: AssetView, name: string, kind: AssetKind, undoable = true) => startTransition(async () => {
    change({ id: asset.id, patch: { name, kind, detail: asset.isNew ? asset.detail : asset.detail.replace(kindLabels[asset.kind], kindLabels[kind]) } });
    const result = await settle(editAsset(asset.id, name, kind));
    if (!result.ok) toast.error("Couldn't save that", result.error);
    else if (undoable) toast.undo({ title: "Changed", description: name, onUndo: () => edit({ ...asset, name, kind }, asset.name, asset.kind, false) });
  });

  const remove = (asset: AssetView) => startTransition(async () => {
    change({ id: asset.id, patch: null });
    const result = await settle(setAssetsRemoved([asset.id], true));
    if (!result.ok) toast.error("Couldn't remove that", result.error);
    else toast.undo({ title: "Removed", description: asset.name, onUndo: () => restore([asset.id], false) });
  });

  return { assets, images, uploading, upload, saveQuote, takeImage, edit, remove };
}
