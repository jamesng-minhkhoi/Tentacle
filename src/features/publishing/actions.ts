"use server";
import type { PostMedia } from "@/lib/threads-limits";
import { tidyParts } from "@/lib/thread";
import type { Draft, Post, PostPart, Result } from "@/lib/types";
import { act, UserError } from "@/server/action";
import { addAssetVersion, undoAddAssetVersion, type AddedVersion } from "@/server/assets";
import { listGroup } from "@/server/db/posts";
import { listProductChannels } from "@/server/db/products";
import { assertPostable, readId, readParts, readTime } from "@/server/draft-input";
import { hideDraft, sendOpenDraft, writeDraft, type DraftInput } from "@/server/drafts";
import { saveMedia } from "@/server/media";
import { readTimes, retryPost, syncPosts, undoSend, updateScheduled, type ReadTimesOptions, type Times, type When } from "@/server/posts";

export const saveDraftAction = async (input: DraftInput): Promise<Result<Draft>> => act(() => writeDraft(input));

export async function setDraftRemovedAction(id: string, removed: boolean): Promise<Result> {
  return act(async () => { await hideDraft(id, removed === true); return undefined; });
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

/** Behind Add to queue, Schedule and Post now. */
export const sendDraftAction = async (draftId: string, when: When): Promise<Result<Post[]>> => act(async () => sendOpenDraft(draftId, readWhen(when)));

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
export async function readTimesAction(channelIds: string[], except: string | null, options?: ReadTimesOptions): Promise<Result<Times>> {
  return act(async () => readTimes(Array.isArray(channelIds) ? channelIds.slice(0, 50).map(readId) : [], except === null ? null : readId(except), options), { refresh: false });
}

export const syncAction = async (force = false): Promise<Result<{ syncedAt: number | null; error: string | null }>> =>
  act(() => syncPosts({ force: force === true }));

/** Adds a version of an asset picture for the post's language from Composer or Remix. */
export async function addLanguagePictureAction(rootId: string, form: FormData, language: string): Promise<Result<AddedVersion>> {
  return act(async () => {
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) throw new UserError("That file is empty.");
    return addAssetVersion(readId(rootId), file.name, Buffer.from(await file.arrayBuffer()), readId(language));
  });
}

export async function undoLanguagePictureAction(addedId: string, replacedId: string | null, previousRootId: string | null): Promise<Result> {
  return act(async () => { await undoAddAssetVersion(readId(addedId), replacedId, previousRootId); return undefined; });
}
