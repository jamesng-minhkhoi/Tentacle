"use client";
import { startTransition, useOptimistic, useState } from "react";
import { toast } from "@/components/ui";
import type { MemoryItem, MemoryPart, Result } from "@/lib/types";
import { addMemory, copyTaste, editMemory, learnMyVoice, setMemoriesRemoved } from "./actions";

type Change = { id: string; text: string | null };
const apply = (list: MemoryItem[], { id, text }: Change) => (text === null ? list.filter((m) => m.id !== id) : list.map((m) => (m.id === id ? { ...m, text } : m)));

/** The network itself can fail too, not only the action. */
async function settle<T>(work: Promise<Result<T>>): Promise<Result<T>> {
  try { return await work; } catch { return { ok: false, error: "Couldn't reach Tentacle. Check that it's still running, then try again." }; }
}

export function useMemory(productId: string, saved: MemoryItem[]) {
  const [items, change] = useOptimistic(saved, apply);
  const [learning, setLearning] = useState(false);
  const of = (part: MemoryPart) => items.filter((m) => m.part === part);

  const restore = (ids: string[], removed: boolean) => startTransition(async () => {
    const result = await settle(setMemoriesRemoved(ids, removed));
    if (!result.ok) toast.error("Couldn't undo that", result.error);
  });

  const add = async (part: MemoryPart, text: string) => {
    const result = await settle(addMemory(productId, part, text));
    if (result.ok) toast.undo({ title: "Added", onUndo: () => restore([result.data], true) });
    else toast.error("Couldn't add that", result.error);
    return result.ok;
  };

  const undoEdit = (item: MemoryItem) => startTransition(async () => {
    const result = await settle(editMemory(productId, item.id, item.text, item.evidence));
    if (!result.ok) toast.error("Couldn't undo that", result.error);
  });

  const edit = (item: MemoryItem, text: string) => startTransition(async () => {
    change({ id: item.id, text });
    const result = await settle(editMemory(productId, item.id, text));
    if (result.ok) toast.undo({ title: "Changed", onUndo: () => undoEdit(item) });
    else toast.error("Couldn't save that", result.error);
  });

  const remove = (item: MemoryItem) => startTransition(async () => {
    change({ id: item.id, text: null });
    const result = await settle(setMemoriesRemoved([item.id], true));
    if (result.ok) toast.undo({ title: "Removed", description: item.text.slice(0, 80), onUndo: () => restore([item.id], false) });
    else toast.error("Couldn't remove that", result.error);
  });

  const copyFrom = async (product: { id: string; name: string }) => {
    const result = await settle(copyTaste(productId, product.id));
    if (result.ok) toast.undo({ title: `Copied taste from ${product.name}`, onUndo: () => restore(result.data, true) });
    else toast.error("Nothing copied", result.error);
  };

  const learn = async () => {
    setLearning(true);
    const result = await settle(learnMyVoice(productId));
    setLearning(false);
    if (!result.ok) toast.error("Couldn't learn your voice", result.error);
    else if (result.data.length === 0) toast.show("Nothing new to learn yet", "Paste a few more posts, then try again.");
    else toast.undo({ title: `Learned ${result.data.length} thing${result.data.length === 1 ? "" : "s"} about how you sound`, onUndo: () => restore(result.data, true) });
  };

  return { of, add, edit, remove, copyFrom, learn, learning };
}
