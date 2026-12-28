import "server-only";
import { retitle } from "@/lib/post-title";
import { fromParts, partsOf, tidyParts } from "@/lib/thread";
import type { Draft, Post, PostPart } from "@/lib/types";
import { UserError } from "./action";
import { newId } from "./db";
import { getDraft, listDrafts, listGroup, saveDraft, setDraftRemoved } from "./db/posts";
import { listProductChannels } from "./db/products";
import { assertPostable, readChannels, readId, readParts, readProductId } from "./draft-input";
import { sendDraft, type When } from "./posts";

export type DraftInput = { id: string | null; productId: string; parts: PostPart[]; channelIds: string[]; /** Channels that get every part as one post. */ joined: string[] };

/** Drafts still in the list. A removed or already sent one is not. */
export async function openDraft(id: string): Promise<Draft> {
  const draft = await getDraft(readId(id));
  const open = draft && (await listDrafts(draft.productId)).some((d) => d.id === id);
  if (!open) throw new UserError("This draft was removed or already sent.");
  return draft;
}

export async function writeDraft(input: DraftInput): Promise<Draft> {
  const before = input.id === null ? null : await openDraft(input.id);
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
}

export async function hideDraft(id: string, removed: boolean): Promise<void> {
  const draftId = readId(id);
  // A draft that became a post is hidden too. Bringing it back would let it be sent twice.
  if (!removed && (await listGroup(draftId)).some((p) => p.state !== "cancelled")) throw new UserError("This draft was already sent.");
  await setDraftRemoved(draftId, removed);
}

/** Throws what stops this draft from going out. */
export async function assertReady(draft: Draft): Promise<void> {
  const channels = (await listProductChannels(draft.productId)).filter((c) => draft.channelIds.includes(c.id));
  await assertPostable(tidyParts(partsOf(draft)), channels, draft.joined);
}

/** Behind Add to queue, Schedule, Post now and an approved list. Nothing else sends a post. */
export async function sendOpenDraft(id: string, when: When, approve?: (saved: Draft) => Promise<void>): Promise<Post[]> {
  const draft = await openDraft(id);
  await assertReady(draft);
  return sendDraft(draft, when, approve);
}
