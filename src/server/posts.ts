import "server-only";
import { channelSlots, freeSlots } from "@/lib/slots";
import { retitle } from "@/lib/post-title";
import type { Channel, Draft, MediaItem, Post } from "@/lib/types";
import { UserError } from "./action";
import { noteBuffer } from "./connections";
import { newId, run } from "./db";
import { getDraft, getPost, insertPost, listAllPosts, listGroup, patchPost, saveDraft, setDraftRemoved } from "./db/posts";
import { listChannels } from "./db/products";
import { PublishError, publisher, type UploadedMedia } from "./publisher";
import { findLost, fromRemote } from "./sync";

export { syncPosts } from "./sync";
export type When = { mode: "queue" } | { mode: "schedule"; dueAt: number } | { mode: "now" };

/** Buffer's Free plan holds this many scheduled posts per channel. */
export const queueLimit = 10;
const unconfirmed = "Buffer didn't confirm this one. Checking before trying again.";
const madeInBuffer = (groupId: string) => groupId.startsWith("buffer-");

const busy = new Set<string>();
/** One change at a time per post, so a double click can't send twice. */
async function exclusive<T>(key: string, work: () => Promise<T>): Promise<T> {
  if (busy.has(key)) throw new UserError("Still working on this post. Give it a moment.");
  busy.add(key);
  try { return await work(); } finally { busy.delete(key); }
}

async function withBuffer<T>(work: () => Promise<T>): Promise<T> {
  try { return await work(); } catch (error) {
    if (!(error instanceof PublishError)) throw error;
    await noteBuffer(error);
    throw new UserError(error.message);
  }
}

async function targets(draft: Draft): Promise<Channel[]> {
  const all = await listChannels();
  const found = draft.channelIds.map((id) => all.find((c) => c.id === id && c.productId === draft.productId));
  if (!found.length || found.some((c) => !c)) throw new UserError("Pick at least one channel that belongs to this product.");
  return found as Channel[];
}

function checkWords(channel: Channel, caption: string, media: MediaItem[]) {
  if (!caption.trim() && !media.length) throw new UserError("Write something or add a picture first.");
  if (channel.service === "threads" && Buffer.byteLength(caption) > 500) throw new UserError("This is too long for Threads. The limit is 500.");
}

async function checkRoom(channel: Channel, when: When, posts: Post[]) {
  if (channel.disconnected) throw new UserError(`${channel.displayName} is disconnected. Reconnect it in Buffer, then try again.`);
  const waiting = posts.filter((p) => p.channelId === channel.id && (p.state === "scheduled" || p.state === "sending")).length;
  if (when.mode !== "now" && waiting >= queueLimit) throw new UserError(`The queue for ${channel.displayName} is full. Buffer's Free plan holds ${queueLimit} posts per channel.`);
}

async function uploadAll(channels: Channel[], media: MediaItem[]) {
  const uploads = new Map<string, UploadedMedia[]>();
  for (const id of new Set(channels.map((c) => c.organizationId))) uploads.set(id, await Promise.all(media.map((m) => publisher.upload(id, m))));
  return uploads;
}

/** Hands one saved post to Buffer and records exactly what is known afterwards. */
async function deliver(post: Post, channel: Channel, assetIds: UploadedMedia[], when: When): Promise<Post> {
  try {
    const remote = await publisher.create({ channel, text: post.caption, assetIds, when });
    await patchPost(post.id, fromRemote(remote));
    await noteBuffer(null);
  } catch (error) {
    const sure = error instanceof PublishError && error.kind !== "unknown";
    if (error instanceof PublishError) await noteBuffer(error);
    else console.error(error);
    await patchPost(post.id, sure ? { state: "failed", error: error.message } : { error: unconfirmed }, ["sending"]);
  }
  return await getPost(post.id) ?? post;
}

/** The only path to Buffer's createPost. Validates every channel first, so it sends to all of them or none. */
export async function sendDraft(draft: Draft, when: When): Promise<Post[]> {
  return exclusive(draft.id, async () => {
    const saved = await getDraft(draft.id);
    if (!saved) throw new UserError("Save this post first.");
    const channels = await targets(saved);
    if (when.mode === "schedule" && !(when.dueAt > Date.now())) throw new UserError("Pick a time that hasn't passed yet.");
    const existing = await listAllPosts();
    for (const channel of channels) { checkWords(channel, saved.caption, saved.media); await checkRoom(channel, when, existing); }
    const uploads = await withBuffer(() => uploadAll(channels, saved.media));
    // Taking the draft off the list is the claim: only one request can win it.
    if ((await run("UPDATE draft SET removed_at = ? WHERE id = ? AND removed_at IS NULL", [Date.now(), saved.id])) !== 1) throw new UserError("This post was already sent.");
    const rows = channels.map((channel): Post => ({
      id: newId(), groupId: saved.id, productId: saved.productId, channelId: channel.id, title: saved.title, caption: saved.caption, media: saved.media,
      formatName: saved.formatName, state: "sending", bufferPostId: null, dueAt: when.mode === "schedule" ? when.dueAt : null, sentAt: null, error: null,
      url: null, metrics: {}, metricsAt: null, createdAt: Date.now(),
    }));
    for (const row of rows) await insertPost(row);
    const sent: Post[] = [];
    for (const [i, row] of rows.entries()) sent.push(await deliver(row, channels[i], uploads.get(channels[i].organizationId) ?? [], when));
    if (sent.every((p) => p.state === "failed")) {
      for (const p of sent) await patchPost(p.id, { state: "cancelled" });
      await setDraftRemoved(saved.id, false);
      throw new UserError(sent[0].error ?? "Buffer didn't accept this post.");
    }
    return sent;
  });
}

const liveGroup = async (groupId: string) => (await listGroup(groupId)).filter((p) => p.state !== "cancelled");

/** Undo: takes scheduled posts back out of Buffer and restores the draft. Refuses once a post is published. */
export async function undoSend(groupId: string): Promise<Draft> {
  if (madeInBuffer(groupId)) throw new UserError("This post was made in Buffer. Remove it there.");
  return exclusive(groupId, async () => {
    const posts = await liveGroup(groupId);
    const draft = await getDraft(groupId);
    if (!posts.length || !draft) throw new UserError("This post is no longer in the queue.");
    if (posts.some((p) => p.state === "sending" && !p.bufferPostId)) throw new UserError("Buffer hasn't confirmed this post yet. Refresh the queue, then try again.");
    await withBuffer(async () => {
      const onBuffer = posts.filter((p) => p.bufferPostId);
      const remote = await Promise.all(onBuffer.map((p) => publisher.get(p.bufferPostId ?? "")));
      for (const [i, r] of remote.entries()) if (r) await patchPost(onBuffer[i].id, fromRemote(r));
      if (remote.some((r) => r?.state === "published" || r?.state === "sending")) throw new UserError("Too late to undo. This post already went out.");
      for (const [i, r] of remote.entries()) {
        if (r) await publisher.remove(r.id);
        await patchPost(onBuffer[i].id, { state: "cancelled" });
      }
      for (const p of posts.filter((x) => !x.bufferPostId)) await patchPost(p.id, { state: "cancelled" });
    });
    const latest = posts[0];
    await saveDraft({ ...draft, caption: latest.caption, media: latest.media, updatedAt: Date.now() });
    await setDraftRemoved(groupId, false);
    return await getDraft(groupId) ?? draft;
  });
}

export async function updateScheduled(groupId: string, change: { caption?: string; media?: MediaItem[]; dueAt?: number }): Promise<Post[]> {
  return exclusive(groupId, async () => {
    const posts = await liveGroup(groupId);
    if (!posts.length || posts.some((p) => p.state !== "scheduled" || !p.bufferPostId)) throw new UserError("Only posts waiting in the queue can be changed.");
    if (change.dueAt !== undefined && !(change.dueAt > Date.now())) throw new UserError("Pick a time that hasn't passed yet.");
    const channels = (await listChannels()).filter((c) => posts.some((p) => p.channelId === c.id));
    for (const channel of channels) checkWords(channel, change.caption ?? posts[0].caption, change.media ?? posts[0].media);
    await withBuffer(async () => {
      const uploads = change.media ? await uploadAll(channels, change.media) : null;
      for (const post of posts) {
        const organizationId = channels.find((c) => c.id === post.channelId)?.organizationId ?? "";
        const remote = await publisher.edit(post.bufferPostId ?? "", { text: change.caption, dueAt: change.dueAt, assetIds: uploads?.get(organizationId) });
        await patchPost(post.id, { ...fromRemote(remote), caption: change.caption ?? post.caption, title: retitle(post, change.caption ?? post.caption), media: change.media ?? post.media });
      }
    });
    return liveGroup(groupId);
  });
}

/** Looks for the post in Buffer first and only sends again when it is confirmed absent. */
export async function retryPost(postId: string): Promise<Post> {
  const first = await getPost(postId);
  if (!first) throw new UserError("This post no longer exists.");
  return exclusive(first.groupId, async () => {
    const post = await getPost(postId) ?? first;
    if (post.state !== "failed" && post.state !== "sending") return post;
    const channel = (await listChannels()).find((c) => c.id === post.channelId);
    if (!channel) throw new UserError("This channel is no longer connected.");
    if (madeInBuffer(post.groupId)) throw new UserError("This post was made in Buffer. Try it again there.");
    return withBuffer(async () => {
      if (!post.bufferPostId) {
        const all = await listAllPosts();
        const { posts, complete } = await publisher.list(channel.organizationId, [channel.id]);
        const found = findLost(post, posts, new Set(all.flatMap((p) => p.bufferPostId ?? [])));
        if (found) { await patchPost(post.id, fromRemote(found)); return await getPost(post.id) ?? post; }
        if (!complete || (post.state === "sending" && Date.now() - post.createdAt < 60_000)) throw new UserError("Buffer may still be saving this post. Try again in a minute.");
      } else {
        const remote = await publisher.get(post.bufferPostId);
        if (remote && remote.state !== "failed") { await patchPost(post.id, fromRemote(remote)); return await getPost(post.id) ?? post; }
      }
      const when: When = post.dueAt && post.dueAt > Date.now() ? { mode: "schedule", dueAt: post.dueAt } : { mode: "queue" };
      await checkRoom(channel, when, (await listAllPosts()).filter((p) => p.id !== post.id));
      const uploads = await uploadAll([channel], post.media);
      if (post.bufferPostId) await publisher.remove(post.bufferPostId).catch(() => undefined);
      await patchPost(post.id, { state: "sending", bufferPostId: null, error: null });
      return deliver(post, channel, uploads.get(channel.organizationId) ?? [], when);
    });
  });
}

/** Next free time across these channels' Buffer slots, or null when no slots are known. */
export async function nextFreeSlot(channelIds: string[]): Promise<number | null> {
  const channels = (await listChannels()).filter((c) => channelIds.includes(c.id));
  const waiting = (await listAllPosts()).filter((p) => p.state === "scheduled" || p.state === "sending");
  const now = Date.now();
  const next = channels.flatMap((c) => freeSlots(channelSlots(c, now, now + 14 * 86_400_000), waiting.filter((p) => p.channelId === c.id).map((p) => p.dueAt))[0] ?? []);
  return next.length ? Math.min(...next) : null;
}
