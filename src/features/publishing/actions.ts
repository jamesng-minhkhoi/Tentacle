"use server";
import { retitle } from "@/lib/post-title";
import type { PostMedia } from "@/lib/threads-limits";
import { fromParts, partsOf, tidyParts } from "@/lib/thread";
import type { Draft, Post, PostPart, Result } from "@/lib/types";
import { act, UserError } from "@/server/action";
import { newId } from "@/server/db";
import { getDraft, listDrafts, listGroup, saveDraft, setDraftRemoved } from "@/server/db/posts";
import { listProductChannels } from "@/server/db/products";
import { saveMedia } from "@/server/media";
import { readTimes, retryPost, sendDraft, syncPosts, undoSend, updateScheduled, type Times, type When } from "@/server/posts";
import { assertPostable, readChannels, readId, readParts, readProductId, readTime } from "./input";

export type DraftInput = { id: string | null; productId: string; parts: PostPart[]; channelIds: string[]; /** Channels that get every part as one post. */ joined: string[] };

/** Drafts still in the list. A removed or already sent one is not. */
async function openDraft(id: string): Promise<Draft> {
  const draft = await getDraft(id);
  const open = draft && (await listDrafts(draft.productId)).some((d) => d.id === id);
  if (!open) throw new UserError("This draft was removed or already sent.");
  return draft;
}

export async function saveDraftAction(input: DraftInput): Promise<Result<Draft>> {
  return act(async () => {
    const before = input.id === null ? null : await openDraft(readId(input.id));
    const productId = before?.productId ?? await readProductId(input.productId);
    const words = fromParts(tidyParts(await readParts(input.parts)));
    const channelIds = await readChannels(input.channelIds, productId);
    const draft: Draft = {
      id: before?.id ?? newId(), productId, ...words, title: retitle(before, words.caption),
      channelIds, joined: (await readChannels(input.joined, productId)).filter((c) => channelIds.includes(c)), formatName: before?.formatName ?? null, remixId: before?.remixId ?? null,
      createdAt: before?.createdAt ?? Date.now(), updatedAt: Date.now(),
    };
    await saveDraft(draft);
    return draft;
  });
}

export async function setDraftRemovedAction(id: string, removed: boolean): Promise<Result> {
  return act(async () => {
    const draftId = readId(id);
    // A draft that became a post is hidden too. Bringing it back would let it be sent twice.
    if (!removed && (await listGroup(draftId)).some((p) => p.state !== "cancelled")) throw new UserError("This draft was already sent.");
    await setDraftRemoved(draftId, removed === true);
    return undefined;
  });
}

export async function uploadMediaAction(form: FormData): Promise<Result<PostMedia>> {
  return act(async () => {
    const file = form.get("file");
    if (!(file instanceof File)) throw new UserError("Choose a file first.");
    return { ...(await saveMedia(Buffer.from(await file.arrayBuffer()))), bytes: file.size };
  }, { refresh: false });
}

function readWhen(when: When): When {
  if (when?.mode === "now" || when?.mode === "queue") return { mode: when.mode };
  if (when?.mode === "schedule") return { mode: "schedule", dueAt: readTime(when.dueAt) };
  throw new UserError("Choose when it goes out.");
}

/** Behind Add to queue, Schedule and Post now. Nothing else in the app sends a post. */
export async function sendDraftAction(draftId: string, when: When): Promise<Result<Post[]>> {
  return act(async () => {
    const time = readWhen(when);
    const draft = await openDraft(readId(draftId));
    await assertPostable(tidyParts(partsOf(draft)), (await listProductChannels(draft.productId)).filter((c) => draft.channelIds.includes(c.id)), draft.joined);
    return sendDraft(draft, time);
  });
}

export const undoSendAction = async (groupId: string): Promise<Result<Draft>> => act(() => undoSend(readId(groupId)));

export async function updatePostAction(groupId: string, change: { parts?: PostPart[]; dueAt?: number }): Promise<Result<Post[]>> {
  return act(async () => {
    const id = readId(groupId);
    const posts = (await listGroup(id)).filter((p) => p.state !== "cancelled");
    if (!posts.length) throw new UserError("This post is no longer in the queue.");
    const next = {
      ...(change.parts !== undefined && { parts: tidyParts(await readParts(change.parts)) }),
      ...(change.dueAt !== undefined && { dueAt: readTime(change.dueAt) }),
    };
    const channels = (await listProductChannels(posts[0].productId)).filter((c) => posts.some((p) => p.channelId === c.id));
    if (next.parts) await assertPostable(next.parts, channels, posts.flatMap((p) => (p.joined ? [p.channelId] : [])));
    return updateScheduled(id, next);
  });
}

export const retryPostAction = async (postId: string): Promise<Result<Post>> => act(() => retryPost(readId(postId)));

/** Free and taken times on these channels. `except` is the post being edited. */
export async function readTimesAction(channelIds: string[], except: string | null): Promise<Result<Times>> {
  return act(async () => readTimes(Array.isArray(channelIds) ? channelIds.slice(0, 50).map(readId) : [], except === null ? null : readId(except)), { refresh: false });
}

export const syncAction = async (force = false): Promise<Result<{ syncedAt: number | null; error: string | null }>> =>
  act(() => syncPosts({ force: force === true }));
