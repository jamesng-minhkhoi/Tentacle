"use client";
import { startTransition, useOptimistic, useState } from "react";
import { toast } from "@/components/ui";
import { channelLabels, type ChannelName } from "@/lib/channels";
import type { MemoryItem, MemoryPart, Result } from "@/lib/types";
import { toneChannel, addMemory, changeScope, undoScope, copyChannelMemory, copyFromThreads, editMemory, learnMyVoice, setMemoriesAndFormatsRemoved, setMemoriesRemoved } from "./actions";

type Change = { id: string; text: string | null; scope?: string[] | null };
const apply = (list: MemoryItem[], { id, text, scope }: Change) => (text === null ? list.filter((m) => m.id !== id) : list.map((m) => (m.id === id ? { ...m, text, scope: scope === undefined ? m.scope : scope } : m)));

/** The network itself can fail too, not only the action. */
async function settle<T>(work: Promise<Result<T>>): Promise<Result<T>> {
  try { return await work; } catch { return { ok: false, error: "Couldn't reach Tentacle. Check that it's still running, then try again." }; }
}

export function useMemory(productId: string, saved: MemoryItem[]) {
  const [items, change] = useOptimistic(saved, apply);
  const [learning, setLearning] = useState(false);
  const [copying, setCopying] = useState(false);
  const of = (part: MemoryPart, channel?: ChannelName | null) =>
    items.filter((m) => m.part === part && (channel === undefined || m.channel === channel));

  const restore = (ids: string[], removed: boolean) => startTransition(async () => {
    const result = await settle(setMemoriesRemoved(ids, removed));
    if (!result.ok) toast.error("Couldn't undo that", result.error);
  });

  const add = async (part: MemoryPart, text: string, channel: ChannelName | null = null, scope: string[] | null = null) => {
    const result = await settle(addMemory(productId, part, text, channel, scope));
    if (result.ok) toast.undo({ title: "Added", onUndo: () => restore([result.data], true) });
    else toast.error("Couldn't add that", result.error);
    return result.ok;
  };

  const scope = (item: MemoryItem, next: string[] | null) => startTransition(async () => {
    change({ id: item.id, text: item.text, scope: next });
    const result = await settle(changeScope(productId, item.id, next));
    if (!result.ok) return toast.error("Couldn't change where it's used", result.error);
    toast.undo({ title: "Changed where it’s used", onUndo: async () => {
      const undo = await settle(undoScope(productId, item.id, result.data));
      if (!undo.ok) toast.error("Couldn't undo that", undo.error);
    } });
  });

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

  const copyFrom = async (product: { id: string; name: string }, channel: ChannelName) => {
    const result = await settle(copyChannelMemory(productId, product.id, channel));
    if (result.ok) toast.undo({ title: `Copied hooks and rules from ${product.name}`, onUndo: () => restore(result.data, true) });
    else toast.error("Nothing copied", result.error);
  };

  const copyThreads = async (toChannel: ChannelName) => {
    setCopying(true);
    const result = await settle(copyFromThreads(productId, toChannel));
    setCopying(false);
    if (!result.ok) return toast.error("Nothing copied", result.error);
    const { memoryIds, formatIds } = result.data;
    toast.undo({
      title: `Copied from Threads to ${channelLabels[toChannel]}`,
      onUndo: () => startTransition(async () => {
        const undo = await settle(setMemoriesAndFormatsRemoved(memoryIds, formatIds, true));
        if (!undo.ok) toast.error("Couldn't undo that", undo.error);
      }),
    });
  };

  const limit = async (item: MemoryItem, channel: ChannelName | null) => {
    const result = await settle(toneChannel(productId, item.id, channel));
    if (!result.ok) return toast.error("Couldn’t change the channel", result.error);
    toast.undo({ title: "Changed channel", onUndo: async () => {
      const undo = await settle(toneChannel(productId, item.id, item.channel));
      if (!undo.ok) toast.error("Couldn’t undo that", undo.error);
    } });
  };
  const learn = async (channel: ChannelName | null = null) => {
    setLearning(true);
    const result = await settle(learnMyVoice(productId, channel));
    setLearning(false);
    if (!result.ok) toast.error("Couldn't learn your voice", result.error);
    else if (result.data.length === 0) toast.show("Nothing new to learn yet", "Paste a few more posts, then try again.");
    else toast.undo({ title: `Learned ${result.data.length} thing${result.data.length === 1 ? "" : "s"} about how you sound`, onUndo: () => restore(result.data, true) });
  };

  return { of, limit, add, scope, edit, remove, copyFrom, copyThreads, copying, learn, learning };
}
