"use server";
import { channelLabels, checkChannelForPart, isChannelName, type ChannelName } from "@/lib/channels";
import { normalizeSubreddit } from "@/lib/starter-writing";
import type { MemoryItem, MemoryPart, Result } from "@/lib/types";
import { act, UserError } from "@/server/action";
import { newId } from "@/server/db";
import { listFormats, listMemory, saveAsset, saveFormat, saveMemory, setAssetRemoved, setFormatRemoved, setMemoryRemoved } from "@/server/db/create";
import { getProduct, getSetting, setSetting } from "@/server/db/products";
import { ensureStarterFormats } from "@/server/formats";
import { ensureStarterWriting, learnVoice } from "@/server/memory";
import { scanFolder } from "@/server/scan";
import { isPart, parts } from "./parts";

async function productOf(id: unknown) {
  const product = typeof id === "string" ? await getProduct(id) : null;
  if (!product) throw new UserError("That product isn't here anymore.");
  return product;
}

function checkText(text: unknown, part: MemoryPart): string {
  const clean = typeof text === "string" ? text.trim() : "";
  if (!clean) throw new UserError("Write something first.");
  if (clean.length > parts[part].max) throw new UserError(`Keep it under ${parts[part].max} characters.`);
  return clean;
}

export async function addMemory(productId: string, part: MemoryPart, text: string, channel: ChannelName | null = null): Promise<Result<string>> {
  return act(async () => {
    const product = await productOf(productId);
    if (!isPart(part)) throw new UserError("Choose where this belongs.");
    const scoped = checkChannelForPart(part, channel);
    if (!scoped.ok) throw new UserError(scoped.error);
    let clean = checkText(text, part);
    if (part === "place") {
      const sub = normalizeSubreddit(clean);
      if (!sub) throw new UserError("Enter a subreddit name like r/cats.");
      const exists = (await listMemory(product.id)).some((m) => m.part === "place" && m.channel === scoped.channel && m.text.toLowerCase() === sub.toLowerCase());
      if (exists) throw new UserError(`${sub} is already in the list.`);
      clean = sub;
    }
    const id = newId();
    await saveMemory({ id, productId: product.id, part, channel: scoped.channel, text: clean, evidence: parts[part].evidence, createdAt: Date.now() });
    return id;
  });
}

/** Saves one hook or rule per ticked channel. Returns all ids so one Undo removes them together. */
export async function addMemoryToChannels(productId: string, part: "hook" | "rule", text: string, channels: ChannelName[]): Promise<Result<string[]>> {
  return act(async () => {
    const product = await productOf(productId);
    if (part !== "hook" && part !== "rule") throw new UserError("Choose a hook or a rule.");
    if (!Array.isArray(channels) || channels.length === 0 || !channels.every(isChannelName)) {
      throw new UserError("Tick at least one channel.");
    }
    const unique = [...new Set(channels)];
    const clean = checkText(text, part);
    const now = Date.now();
    const ids: string[] = [];
    for (const [i, channel] of unique.entries()) {
      const id = newId();
      ids.push(id);
      await saveMemory({ id, productId: product.id, part, channel, text: clean, evidence: parts[part].evidence, createdAt: now + i });
    }
    return ids;
  });
}

/** Fixing something Tentacle learned makes it yours. `evidence` is only sent by Undo, to put the old line back. */
export async function editMemory(productId: string, id: string, text: string, evidence?: string): Promise<Result> {
  return act(async () => {
    const product = await productOf(productId);
    const item = (await listMemory(product.id)).find((m) => m.id === id);
    if (!item) throw new UserError("That was removed. Undo the removal first.");
    if (evidence !== undefined && (typeof evidence !== "string" || evidence.length > 200)) throw new UserError("Couldn't restore that.");
    const next = evidence ?? (item.evidence.startsWith("You ") ? item.evidence : "You corrected this");
    await saveMemory({ ...item, text: checkText(text, item.part), evidence: next });
    return undefined;
  });
}

export async function setMemoriesRemoved(ids: string[], removed: boolean): Promise<Result> {
  return act(async () => {
    if (!Array.isArray(ids) || ids.length > 200 || !ids.every((id) => typeof id === "string")) throw new UserError("Couldn't find those items.");
    for (const id of ids) await setMemoryRemoved(id, removed === true);
    return undefined;
  });
}

export async function setMemoriesAndFormatsRemoved(memoryIds: string[], formatIds: string[], removed: boolean): Promise<Result> {
  return act(async () => {
    if (!Array.isArray(memoryIds) || !Array.isArray(formatIds) || memoryIds.length > 200 || formatIds.length > 200) throw new UserError("Couldn't undo that.");
    if (!memoryIds.every((id) => typeof id === "string") || !formatIds.every((id) => typeof id === "string")) throw new UserError("Couldn't undo that.");
    for (const id of memoryIds) await setMemoryRemoved(id, removed === true);
    for (const id of formatIds) await setFormatRemoved(id, removed === true);
    return undefined;
  });
}

/** Copies another product's hooks and rules for `channel`, skipping duplicates. */
export async function copyChannelMemory(productId: string, fromId: string, channel: ChannelName): Promise<Result<string[]>> {
  return act(async () => {
    if (!isChannelName(channel)) throw new UserError("Choose a channel first.");
    const [product, from] = await Promise.all([productOf(productId), productOf(fromId)]);
    await ensureStarterWriting(from.id, from.name);
    const key = (m: MemoryItem) => `${m.part}:${m.text.trim().toLowerCase()}`;
    const here = new Set((await listMemory(product.id)).filter((m) => m.channel === channel && (m.part === "hook" || m.part === "rule")).map(key));
    const items = (await listMemory(from.id)).filter((m) => m.channel === channel && (m.part === "hook" || m.part === "rule") && !here.has(key(m)));
    if (items.length === 0) throw new UserError(`${from.name} has no hooks or rules for ${channelLabels[channel]} that aren't already here.`);
    const now = Date.now();
    const copies = items.map((m, i) => ({ ...m, id: newId(), productId: product.id, evidence: `Copied from ${from.name}`, createdAt: now + i }));
    for (const copy of copies) await saveMemory(copy);
    return copies.map((c) => c.id);
  });
}

/** Copies Threads formats, hooks and rules to another channel, skipping what is already there. */
export async function copyFromThreads(productId: string, toChannel: ChannelName): Promise<Result<{ formatIds: string[]; memoryIds: string[] }>> {
  return act(async () => {
    if (!isChannelName(toChannel) || toChannel === "threads") throw new UserError("Choose another channel.");
    const product = await productOf(productId);
    await Promise.all([ensureStarterFormats(), ensureStarterWriting(product.id, product.name)]);
    const label = channelLabels[toChannel];
    const reason = `From Threads, not tested on ${label}`;
    const allFormats = await listFormats();
    const existingFormats = new Set(allFormats.filter((f) => f.channel === toChannel).map((f) => f.name.trim().toLowerCase()));
    const now = Date.now();
    const formatIds: string[] = [];
    for (const [i, f] of allFormats.filter((x) => x.channel === "threads" && !existingFormats.has(x.name.trim().toLowerCase())).entries()) {
      const id = newId();
      formatIds.push(id);
      if (f.hasImage) {
        const img = await getSetting(`format-image:${f.id}`);
        if (img) await setSetting(`format-image:${id}`, img);
      }
      await saveFormat({ ...f, id, channel: toChannel, source: "copied:threads", why: reason, createdAt: now + i });
    }
    const allMemory = await listMemory(product.id);
    const key = (m: MemoryItem) => `${m.part}:${m.text.trim().toLowerCase()}`;
    const existingMemory = new Set(allMemory.filter((m) => m.channel === toChannel && (m.part === "hook" || m.part === "rule")).map(key));
    const memoryIds: string[] = [];
    for (const [i, m] of allMemory.filter((x) => x.channel === "threads" && (x.part === "hook" || x.part === "rule") && !existingMemory.has(key(x))).entries()) {
      const id = newId();
      memoryIds.push(id);
      await saveMemory({ ...m, id, channel: toChannel, evidence: reason, createdAt: now + i });
    }
    if (!formatIds.length && !memoryIds.length) throw new UserError("Everything from Threads is already here.");
    return { formatIds, memoryIds };
  });
}

export async function learnMyVoice(productId: string): Promise<Result<string[]>> {
  return act(async () => learnVoice((await productOf(productId)).id));
}

/** Runs after Knowledge is on screen. Refreshes only when new releases come in. */
export async function lookInFolder(productId: string): Promise<Result<{ added: number; images: string[] }>> {
  return act(async () => scanFolder(await productOf(productId)), { refresh: false });
}

export async function addQuote(productId: string, text: string): Promise<Result<string>> {
  return act(async () => {
    const product = await productOf(productId);
    const clean = typeof text === "string" ? text.trim() : "";
    if (!clean || clean.length > 1000) throw new UserError("Write the quote first, up to 1,000 characters.");
    const id = newId();
    await saveAsset({
      id, productId: product.id, kind: "quote", name: "A saved quote", file: null, mime: null, width: null, height: null,
      text: clean, source: "You saved this", usedCount: 0, createdAt: Date.now(),
    });
    return id;
  });
}

export async function setKnowledgeAssetsRemoved(ids: string[], removed: boolean): Promise<Result> {
  return act(async () => {
    if (!Array.isArray(ids) || ids.length > 200 || !ids.every((id) => typeof id === "string")) throw new UserError("Couldn't find those items.");
    for (const id of ids) await setAssetRemoved(id, removed === true);
    return undefined;
  });
}
