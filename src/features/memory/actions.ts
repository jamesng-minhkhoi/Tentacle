"use server";
import { channelLabels, checkChannelForPart, isChannelName, type ChannelName } from "@/lib/channels";
import { copyParts } from "@/lib/composer";
import { languageCode } from "@/lib/languages";
import { checkPostingHours } from "@/lib/posting-hours";
import { normalizeSubreddit } from "@/lib/starter-writing";
import type { MemoryItem, MemoryPart, PostingHours, Result } from "@/lib/types";
import { act, UserError } from "@/server/action";
import { newId, run } from "@/server/db";
import { listFormats, listMemory, saveFormat, saveMemory, setFormatRemoved, setMemoryRemoved } from "@/server/db/create";
import { getProduct, getSetting, setSetting } from "@/server/db/products";
import { ensureStarterFormats } from "@/server/formats";
import { ensureStarterWriting, learnVoice, rememberScope, restoreScope } from "@/server/memory";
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

export async function addMemory(
  productId: string, part: MemoryPart, text: string, channel: ChannelName | null = null,
  scope: string[] | null = null, languages: string[] | null = null, hours: PostingHours | null = null,
): Promise<Result<string>> {
  return act(async () => {
    const product = await productOf(productId);
    if (!isPart(part)) throw new UserError("Choose where this belongs.");
    const scoped = checkChannelForPart(part, channel);
    if (!scoped.ok) throw new UserError(scoped.error);
    await validateScope(part, scoped.channel, scope);
    const cleanLanguages = cleanMemoryLanguages(part, languages);
    const cleanHours = cleanMemoryHours(part, hours);
    let clean = checkText(text, part);
    if (part === "place") {
      const sub = normalizeSubreddit(clean);
      if (!sub) throw new UserError("Enter a subreddit name like r/cats.");
      const exists = (await listMemory(product.id)).some((m) => m.part === "place" && m.channel === scoped.channel && m.text.toLowerCase() === sub.toLowerCase());
      if (exists) throw new UserError(`${sub} is already in the list.`);
      clean = sub;
    }
    const id = newId();
    await saveMemory({ id, productId: product.id, part, scope, languages: cleanLanguages, hours: cleanHours, channel: scoped.channel, text: clean, evidence: parts[part].evidence, createdAt: Date.now() });
    return id;
  });
}

function cleanMemoryLanguages(part: MemoryPart, languages: string[] | null): string[] | null {
  if (languages === null || !languages.length) return null;
  if (part === "context" || part === "never" || part === "place") throw new UserError("Only rules, hooks, tone and pasted posts have a language.");
  if (!Array.isArray(languages) || languages.some((l) => !languageCode(l))) throw new UserError("Pick valid language codes.");
  return [...new Set(languages.map((l) => languageCode(l) ?? l))];
}

function cleanMemoryHours(part: MemoryPart, hours: PostingHours | null): PostingHours | null {
  if (hours === null) return null;
  if (part !== "rule") throw new UserError("Only posting rules can set hours.");
  const clean = checkPostingHours(hours);
  if (!clean) throw new UserError("Enter valid hours like 18:00 to 21:00 and a valid time zone.");
  return clean;
}

async function validateScope(part: MemoryPart, channel: ChannelName | null, scope: string[] | null) {
  if (scope === null) return;
  if (!channel || (part !== "hook" && part !== "rule")) throw new UserError("Only hooks and rules use formats.");
  const live = new Set((await listFormats()).filter(f => f.channel === channel).map(f => f.id));
  if (!Array.isArray(scope) || !scope.length || scope.length > 50 || new Set(scope).size !== scope.length || !scope.every(id => live.has(id))) {
    throw new UserError("Choose 1 to 50 formats on this channel.");
  }
}

export async function changeScope(productId: string, id: string, scope: string[] | null): Promise<Result<string>> {
  return act(async () => {
    const product = await productOf(productId);
    const item = (await listMemory(product.id)).find(m => m.id === id);
    if (!item || (item.part !== "hook" && item.part !== "rule")) throw new UserError("Choose a hook or rule.");
    await validateScope(item.part, item.channel, scope);
    await saveMemory({ ...item, scope });
    return rememberScope(item);
  });
}

export async function undoScope(productId: string, id: string, key: string): Promise<Result> {
  return act(async () => {
    const product = await productOf(productId);
    const item = (await listMemory(product.id)).find(m => m.id === id);
    if (!item) throw new UserError("That item was removed.");
    await restoreScope(item, key);
    return undefined;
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

const writingKey = (m: MemoryItem) => JSON.stringify([m.part, m.text.trim().toLowerCase(), m.scope?.slice().sort() ?? null]);

/** Copies another product's hooks and rules for `channel`, skipping duplicates. */
export async function copyChannelMemory(productId: string, fromId: string, channel: ChannelName): Promise<Result<string[]>> {
  return act(async () => {
    if (!isChannelName(channel)) throw new UserError("Choose a channel first.");
    const [product, from] = await Promise.all([productOf(productId), productOf(fromId)]);
    await ensureStarterWriting(from.id, from.name);
    const here = new Set((await listMemory(product.id)).filter((m) => m.channel === channel && (m.part === "hook" || m.part === "rule")).map(writingKey));
    const items = (await listMemory(from.id)).filter((m) => m.channel === channel && (m.part === "hook" || m.part === "rule") && !here.has(writingKey(m)));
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
    const targets = new Map(allFormats.filter(f => f.channel === toChannel).map(f => [f.name.trim().toLowerCase(), f.id]));
    const mapping = new Map<string, string>();
    const now = Date.now();
    const formatIds: string[] = [];
    for (const [i, f] of allFormats.filter((x) => x.channel === "threads").entries()) {
      const name = f.name.trim().toLowerCase();
      const existing = targets.get(name);
      const id = existing ?? newId();
      mapping.set(f.id, id);
      if (existing) continue;
      targets.set(name, id);
      formatIds.push(id);
      if (f.hasImage) {
        const img = await getSetting(`format-image:${f.id}`);
        if (img) await setSetting(`format-image:${id}`, img);
      }
      await saveFormat({ ...f, id, parts: copyParts(f, toChannel), channel: toChannel, source: "copied:threads", why: reason, createdAt: now + i });
    }
    const allMemory = await listMemory(product.id);
    const existingMemory = new Set(allMemory.filter((m) => m.channel === toChannel && (m.part === "hook" || m.part === "rule")).map(writingKey));
    const memoryIds: string[] = [];
    for (const [i, m] of allMemory.filter((x) => x.channel === "threads" && (x.part === "hook" || x.part === "rule")).entries()) {
      const scope = m.scope ? [...new Set(m.scope.flatMap(old => mapping.get(old) ?? []))] : null;
      if (scope?.length === 0) continue;
      const key = writingKey({ ...m, scope });
      if (existingMemory.has(key)) continue;
      existingMemory.add(key);
      const id = newId();
      memoryIds.push(id);
      await saveMemory({ ...m, id, scope, channel: toChannel, evidence: reason, createdAt: now + i });
    }
    if (!formatIds.length && !memoryIds.length) throw new UserError("Everything from Threads is already here.");
    return { formatIds, memoryIds };
  });
}

export async function learnMyVoice(productId: string, channel: ChannelName | null = null, language: string | null = null): Promise<Result<string[]>> {
  return act(async () => {
    if (channel !== null && !isChannelName(channel)) throw new UserError("Choose a channel.");
    const lang = language ? languageCode(language) : null;
    if (language && !lang) throw new UserError("Choose a valid language code.");
    return learnVoice((await productOf(productId)).id, channel, lang);
  });
}

export async function setMemoryLanguages(productId: string, id: string, languages: string[] | null): Promise<Result> {
  return act(async () => {
    const product = await productOf(productId);
    const item = (await listMemory(product.id)).find((m) => m.id === id);
    if (!item || item.part === "context" || item.part === "never" || item.part === "place") {
      throw new UserError("Only rules, hooks, tone and pasted posts have a language.");
    }
    if (languages !== null && (!Array.isArray(languages) || languages.some((l) => !languageCode(l)))) {
      throw new UserError("Pick valid language codes.");
    }
    const clean = languages?.length ? [...new Set(languages.map((l) => languageCode(l) ?? l))] : null;
    await saveMemory({ ...item, languages: clean });
    return undefined;
  });
}

export async function setMemoryHours(productId: string, id: string, hours: PostingHours | null): Promise<Result> {
  return act(async () => {
    const product = await productOf(productId);
    const item = (await listMemory(product.id)).find((m) => m.id === id);
    if (!item || item.part !== "rule") throw new UserError("Only posting rules can set hours.");
    const clean = hours === null ? null : checkPostingHours(hours);
    if (hours !== null && !clean) throw new UserError("Enter valid hours like 18:00 to 21:00 and a valid time zone.");
    await saveMemory({ ...item, hours: clean });
    return undefined;
  });
}

export async function toneChannel(productId: string, id: string, channel: ChannelName | null) {
  return act(async () => {
    const product = await productOf(productId);
    if (channel !== null && !isChannelName(channel)) throw new UserError("Choose a channel.");
    const changed = await run("UPDATE memory_item SET channel=? WHERE product_id=? AND id=? AND part IN ('voice','voice-example') AND removed_at IS NULL", [channel, product.id, id]);
    if (!changed) throw new UserError("That line is no longer here.");
    return id;
  });
}

/** Runs after Knowledge is on screen. Refreshes only when new releases come in. */
export async function lookInFolder(productId: string): Promise<Result<{ added: number; images: string[] }>> {
  return act(async () => scanFolder(await productOf(productId)), { refresh: false });
}
