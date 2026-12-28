import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { swapMediaForLanguage } from "@/lib/asset-versions";
import { languageName } from "@/lib/languages";
import { partsOf, tidyParts } from "@/lib/thread";
import { serviceLabel } from "@/lib/threads-limits";
import type { Asset, Channel, Draft, Post, Product } from "@/lib/types";
import { isUserError, UserError } from "./action";
import { getConnection } from "./connections";
import { claimBatch, getBatch, insertBatch, saveOutcome, type Batch, type BatchItem, type BatchOutcome } from "./db/batches";
import { listAssets } from "./db/create";
import { listAllPosts, listGroup } from "./db/posts";
import { listProductChannels } from "./db/products";
import { assertReady, openDraft, sendOpenDraft } from "./drafts";
import { withLock } from "./lock";
import { readMedia } from "./media";
import { checkSlot, readTimes, syncPosts, undoSend } from "./posts";

/** An approval covers one list, sent once, within this time. */
export const listLasts = 7 * 86_400_000;
const mostPosts = 30;

const titleOf = (draft: Draft) => draft.title || draft.caption.split("\n")[0].slice(0, 60) || "Untitled";
export const channelLabelOf = (c: Channel) => `${serviceLabel(c.service)} ${c.displayName || c.name}`;

/** Changes when any word, picture, channel, time, language, format or hook does. Pictures count by what is in the file. */
async function fingerprint(draft: Draft, dueAt: number) {
  const parts = await Promise.all(tidyParts(partsOf(draft)).map(async (p) => ({
    text: p.text,
    media: await Promise.all(p.media.map(async (m) => {
      const file = await readMedia(m.file);
      if (!file) throw new UserError(`A picture is missing from “${titleOf(draft)}”.`);
      return [createHash("sha256").update(file.bytes).digest("hex"), m.alt ?? ""];
    })),
  })));
  return createHash("sha256").update(JSON.stringify([
    draft.productId, parts, [...draft.channelIds].sort(), [...draft.joined].sort(),
    draft.language ?? null, draft.formatName ?? null, draft.hook ?? null, dueAt,
  ])).digest("hex");
}

function mediaWarnings(draft: Draft, assets: Asset[]): string[] {
  if (!draft.language) return [];
  const allMedia = tidyParts(partsOf(draft)).flatMap((p) => p.media);
  const { missing } = swapMediaForLanguage(allMedia, assets, draft.language);
  const target = languageName(draft.language);
  return missing.map((m) => `Picture “${m.name}” has no ${target} version${m.usingLanguage ? ` (using ${languageName(m.usingLanguage)})` : ""}.`);
}

/** A stand-in for a post on this list, so the next one can't take its time or its place in the queue. */
const placeholder = (draft: Draft, channelId: string, dueAt: number) =>
  ({ id: draft.id, groupId: draft.id, channelId, title: titleOf(draft), caption: draft.caption, state: "scheduled", dueAt }) as Post;

/** Checks the whole list as if it were sent now. Any problem stops all of it. */
async function checkList(list: { draft: Draft; dueAt: number }[]) {
  const waiting = await listAllPosts();
  for (const { draft, dueAt } of list) {
    try {
      await assertReady(draft);
      const channels = (await listProductChannels(draft.productId)).filter((c) => draft.channelIds.includes(c.id));
      await checkSlot(channels, dueAt, waiting);
      waiting.push(...channels.map((c) => placeholder(draft, c.id, dueAt)));
    } catch (error) {
      throw isUserError(error) ? new UserError(`“${titleOf(draft)}”: ${error.message}`) : error;
    }
  }
}

export type Pick = { draftId: string; /** Null takes the next free time. */ dueAt: number | null };

/** Gives every post a real time. Chosen times are kept, and the rest fill the free ones in order. */
async function giveTimes(drafts: Draft[], picks: Pick[]) {
  const taken = new Set(picks.flatMap((p) => p.dueAt ?? []));
  const list: { draft: Draft; dueAt: number }[] = [];
  for (const [i, draft] of drafts.entries()) {
    const dueAt = picks[i].dueAt ?? (await readTimes(draft.channelIds, null, { language: draft.language, formatName: draft.formatName })).free.find((at) => !taken.has(at));
    if (dueAt === undefined) throw new UserError(`There is no free time left for “${titleOf(draft)}”. Give it one, like ${draft.id.slice(0, 8)}@2027-01-31T18:30.`);
    taken.add(dueAt);
    list.push({ draft, dueAt });
  }
  return list.sort((a, b) => a.dueAt - b.dueAt);
}

/** Writes down exactly what would go out. Nothing leaves this Mac. */
export async function prepareBatch(product: Product, picks: Pick[]): Promise<Batch> {
  if (!picks.length || picks.length > mostPosts) throw new UserError(`Put 1 to ${mostPosts} drafts on a list.`);
  if (new Set(picks.map((p) => p.draftId)).size !== picks.length) throw new UserError("The same draft is on this list twice.");
  await syncPosts();
  const drafts = await Promise.all(picks.map((p) => openDraft(p.draftId)));
  if (drafts.some((d) => d.productId !== product.id)) throw new UserError(`Every draft on this list must belong to ${product.name}.`);
  const list = await giveTimes(drafts, picks);
  await checkList(list);
  const [channels, assets] = await Promise.all([listProductChannels(product.id), listAssets(product.id)]);
  const items = await Promise.all(list.map(async ({ draft, dueAt }): Promise<BatchItem> => ({
    draftId: draft.id, title: titleOf(draft), dueAt, joined: draft.joined, parts: tidyParts(partsOf(draft)), print: await fingerprint(draft, dueAt),
    language: draft.language ?? null, formatName: draft.formatName ?? null, hook: draft.hook ?? null, warnings: mediaWarnings(draft, assets),
    channels: channels.filter((c) => draft.channelIds.includes(c.id)).map((c) => ({ id: c.id, label: channelLabelOf(c) })),
  })));
  const batch: Batch = { id: `${product.slug}-${randomBytes(3).toString("hex")}`, productId: product.id, items, createdAt: Date.now(), sentAt: null, outcome: [], replacedBy: null };
  await insertBatch(batch);
  return batch;
}

export async function findBatch(id: string): Promise<Batch> {
  const batch = await getBatch(id);
  if (!batch) throw new UserError("There is no list with that ID. Prepare one first.");
  return batch;
}

/** Throws unless this draft is still word for word what was on the list. */
async function assertSame(draft: Draft, item: BatchItem) {
  if (await fingerprint(draft, item.dueAt) !== item.print) throw new UserError(`“${item.title}” changed after this list was made. Prepare a new list.`);
}

async function assertSendable(batch: Batch) {
  if (batch.sentAt) throw new UserError("This list was already sent. A list goes out only once.");
  if (batch.replacedBy) throw new UserError(`A newer list, ${batch.replacedBy}, replaced this one. Show that one and ask about it.`);
  if (Date.now() - batch.createdAt > listLasts) throw new UserError("This list is more than 7 days old. Prepare a new one.");
  const passed = batch.items.find((i) => i.dueAt <= Date.now());
  if (passed) throw new UserError(`The time for “${passed.title}” has passed. Prepare a new list.`);
  const list = await Promise.all(batch.items.map(async (item) => ({ draft: await openDraft(item.draftId), dueAt: item.dueAt, item })));
  for (const { draft, item } of list) await assertSame(draft, item);
  await checkList(list);
}

async function sendItem(item: BatchItem): Promise<BatchOutcome> {
  try {
    const posts = await sendOpenDraft(item.draftId, { mode: "schedule", dueAt: item.dueAt }, (saved) => assertSame(saved, item));
    return { draftId: item.draftId, postIds: posts.map((p) => p.id), error: null };
  } catch (error) {
    if (!isUserError(error)) console.error(error);
    return { draftId: item.draftId, postIds: [], error: isUserError(error) ? error.message : "Something went wrong. Check the queue before trying again." };
  }
}

const exclusive = <T>(id: string, work: () => Promise<T>) => withLock(`batch:${id}`, work, { busy: "This list is being sent right now." });

/** Sends an approved list, once. Refuses the whole list if anything on it is different now. */
export async function sendBatch(id: string): Promise<Batch> {
  return exclusive(id, async () => {
    const batch = await findBatch(id);
    await assertSendable(batch);
    if (!(await claimBatch(id))) throw new UserError("This list was sent or replaced just now. Look at it with: tentacle batch show");
    const outcome: BatchOutcome[] = [];
    for (const item of batch.items) {
      // Without Buffer the rest would fail too, so they stay in Drafts untouched.
      const lost = outcome.some((o) => o.error) && (await getConnection()).state !== "connected";
      outcome.push(lost ? { draftId: item.draftId, postIds: [], error: "Not sent, because Buffer stopped answering." } : await sendItem(item));
      await saveOutcome(id, outcome);
    }
    return findBatch(id);
  });
}

export type ItemState = "in-buffer" | "not-sent" | "partly-sent" | "not-known" | "taken-back";
export type ItemResult = { draftId: string; state: ItemState; /** Why, for every channel that isn't in Buffer. */ problems: string[] };

function stateOf(posts: Post[]): ItemState {
  if (posts.some((p) => p.state === "sending")) return "not-known";
  if (posts.every((p) => p.state === "cancelled")) return "taken-back";
  if (posts.every((p) => p.state === "failed")) return "not-sent";
  return posts.some((p) => p.state === "failed") ? "partly-sent" : "in-buffer";
}

/** Where each post of a sent list stands now. Anything Buffer hasn't confirmed is "not known", never "sent". */
export async function readResults(batch: Batch): Promise<ItemResult[]> {
  if (!batch.sentAt) return [];
  return Promise.all(batch.items.map(async ({ draftId, channels }): Promise<ItemResult> => {
    const done = batch.outcome.find((o) => o.draftId === draftId);
    if (!done) return { draftId, state: "not-known", problems: ["Tentacle stopped before this one was recorded."] };
    if (done.error) return { draftId, state: "not-sent", problems: [done.error] };
    const posts = (await listGroup(draftId)).filter((p) => done.postIds.includes(p.id));
    const label = (p: Post) => channels.find((c) => c.id === p.channelId)?.label ?? "A channel";
    return { draftId, state: stateOf(posts), problems: posts.flatMap((p) => (p.error ? [`${label(p)}: ${p.error}`] : [])) };
  }));
}

export type UndoResult = { title: string; undone: boolean; reason: string | null };

/** Takes back what this list sent and hasn't gone out yet. The posts return to Drafts. */
export async function undoBatch(id: string): Promise<UndoResult[]> {
  return exclusive(id, async () => {
    const batch = await findBatch(id);
    if (!batch.sentAt) throw new UserError("This list wasn't sent, so there is nothing to undo.");
    const results: UndoResult[] = [];
    for (const { draftId, title } of batch.items) {
      const mine = batch.outcome.find((o) => o.draftId === draftId)?.postIds ?? [];
      const live = (await listGroup(draftId)).filter((p) => p.state !== "cancelled" && mine.includes(p.id));
      if (!live.length) { results.push({ title, undone: false, reason: "Not in the queue from this list." }); continue; }
      try { await undoSend(draftId); results.push({ title, undone: true, reason: null }); } catch (error) {
        if (!isUserError(error)) throw error;
        results.push({ title, undone: false, reason: error.message });
      }
    }
    return results;
  });
}
