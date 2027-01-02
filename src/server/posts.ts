import "server-only";
import { isChannelName, type ChannelName } from "@/lib/channels";
import { readerZone } from "@/lib/languages";
import { dailyWindowSlots, inPostingHours, pickHoursRule } from "@/lib/posting-hours";
import { channelSlots, freeSlots } from "@/lib/slots";
import { blanksIn } from "@/lib/blanks";
import { retitle } from "@/lib/post-title";
import { findIssues, fromParts, outgoing, partsOf, tidyParts } from "@/lib/thread";
import type { Channel, Draft, Post, PostingHours, PostPart } from "@/lib/types";
import { UserError } from "./action";
import { noteBuffer } from "./connections";
import { newId, run } from "./db";
import { listFormats, listMemory } from "./db/create";
import { withLock } from "./lock";
import { getDraft, getPost, insertPost, listAllPosts, listGroup, patchPost, saveDraft, setDraftRemoved } from "./db/posts";
import { listChannels } from "./db/products";
import { PublishError, publisher, type NewPart } from "./publisher";
import { findLost, fromRemote } from "./sync";

export { syncPosts } from "./sync";
export type When = { mode: "queue" } | { mode: "schedule"; dueAt: number } | { mode: "now" };

/** Buffer's Free plan holds this many scheduled posts per channel. */
export const queueLimit = 10;
const unconfirmed = "Buffer didn't confirm this one. Checking before trying again.";
const madeInBuffer = (groupId: string) => groupId.startsWith("buffer-");

/** One change at a time per post, so a double click can't send twice. Different posts take turns, so two can't get the same time. */
const exclusive = <T>(key: string, work: () => Promise<T>): Promise<T> =>
  withLock(`post:${key}`, () => withLock("queue", work, { wait: 90_000, busy: "Another post is still being sent. Try again in a minute." }),
    { busy: "Still working on this post. Give it a moment." });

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

function checkWords(channel: Channel, parts: PostPart[], joined: boolean) {
  if (parts.some((p) => !p.text.trim() && !p.media.length)) throw new UserError("Write something or add a picture first.");
  const [blank] = blanksIn(...parts.map((p) => p.text));
  if (blank) throw new UserError(`Fill in [${blank}] first.`);
  const [issue] = findIssues(channel.service, parts, joined);
  if (issue) throw new UserError(issue.text);
}

const minuteOf = (at: number | null) => at !== null && Math.floor(at / 60_000);
/** Two posts never share a time on one channel, and a post that has a time keeps it. */
function checkFree(channelIds: string[], dueAt: number, posts: Post[]) {
  const other = posts.find((p) => channelIds.includes(p.channelId) && ["scheduled", "sending"].includes(p.state) && minuteOf(p.dueAt) === minuteOf(dueAt));
  if (other) throw new UserError(`That time is taken by “${other.title || "another post"}”. Pick another time.`);
}

async function checkRoom(channel: Channel, when: When, posts: Post[]) {
  if (channel.disconnected) throw new UserError(`${channel.displayName} is disconnected. Reconnect it in Buffer, then try again.`);
  const waiting = posts.filter((p) => p.channelId === channel.id && (p.state === "scheduled" || p.state === "sending")).length;
  if (when.mode !== "now" && waiting >= queueLimit) throw new UserError(`The queue for ${channel.displayName} is full. Buffer's Free plan holds ${queueLimit} posts per channel.`);
}

/** Everything that stops a post from taking this time on these channels, given the posts already waiting. */
export async function checkSlot(channels: Channel[], dueAt: number, posts: Post[]) {
  if (!(dueAt > Date.now())) throw new UserError("Pick a time that hasn't passed yet.");
  checkFree(channels.map((c) => c.id), dueAt, posts);
  for (const channel of channels) await checkRoom(channel, { mode: "schedule", dueAt }, posts);
}

/** Every part with its pictures already at Buffer, for each Buffer organization. */
async function uploadAll(channels: Channel[], parts: PostPart[]) {
  const uploads = new Map<string, NewPart[]>();
  for (const id of new Set(channels.map((c) => c.organizationId))) {
    uploads.set(id, await Promise.all(parts.map(async (p) => ({ text: p.text, assetIds: await Promise.all(p.media.map((m) => publisher.upload(id, m))) }))));
  }
  return uploads;
}

/** The same parts as one post, for a channel that can't post a thread. The words come from the same rule the form shows. */
const forChannel = (uploaded: NewPart[], parts: PostPart[], joined: boolean): NewPart[] =>
  joined && parts.length > 1 ? [{ text: outgoing(parts, true)[0].text, assetIds: uploaded.flatMap((p) => p.assetIds) }] : uploaded;

/** Hands one saved post to Buffer and records exactly what is known afterwards. */
async function deliver(post: Post, channel: Channel, uploaded: NewPart[], when: When): Promise<Post> {
  try {
    const parts = forChannel(uploaded, partsOf(post), post.joined);
    const remote = await publisher.create({ channel, parts, when });
    // Half a thread must not go out. It can only be stopped while it still waits for its time.
    if (parts.length > 1 && remote.thread && remote.thread.length !== parts.length && remote.state === "scheduled") {
      await publisher.remove(remote.id);
      throw new PublishError("rejected", `Buffer kept ${remote.thread.length} of ${parts.length} parts, so this post was taken back out.`);
    }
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

/** The only path to Buffer's createPost. Validates every channel first, so it sends to all of them or none.
 *  `approve` sees the draft exactly as it would go out, and throws to stop it. */
export async function sendDraft(draft: Draft, when: When, approve?: (saved: Draft) => Promise<void>): Promise<Post[]> {
  return exclusive(draft.id, async () => {
    const saved = await getDraft(draft.id);
    if (!saved) throw new UserError("Save this post first.");
    await approve?.(saved);
    const channels = await targets(saved);
    if (when.mode === "schedule" && !(when.dueAt > Date.now())) throw new UserError("Pick a time that hasn't passed yet.");
    const existing = await listAllPosts();
    const parts = tidyParts(partsOf(saved));
    if (when.mode === "schedule") checkFree(channels.map((c) => c.id), when.dueAt, existing);
    for (const channel of channels) { checkWords(channel, parts, saved.joined.includes(channel.id)); await checkRoom(channel, when, existing); }
    const uploads = await withBuffer(() => uploadAll(channels, parts));
    // Taking the draft off the list is the claim: only one request can win it, and only with the words checked above.
    if ((await run("UPDATE draft SET removed_at = ? WHERE id = ? AND updated_at = ? AND removed_at IS NULL", [Date.now(), saved.id, saved.updatedAt])) !== 1) {
      throw new UserError("This post was already sent, or changed just now. Open it again to check.");
    }
    const rows = channels.map((channel): Post => ({
      id: newId(), groupId: saved.id, productId: saved.productId, channelId: channel.id, title: saved.title, caption: parts[0].text, media: parts[0].media,
      more: parts.slice(1), joined: saved.joined.includes(channel.id), formatName: saved.formatName, language: saved.language ?? null, hook: saved.hook ?? null, state: "sending", bufferPostId: null, dueAt: when.mode === "schedule" ? when.dueAt : null, sentAt: null, error: null,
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
    await saveDraft({
      ...draft, caption: latest.caption, media: latest.media, more: latest.more,
      formatName: latest.formatName ?? draft.formatName, language: latest.language ?? draft.language ?? null, hook: latest.hook ?? draft.hook ?? null,
      updatedAt: Date.now(),
    });
    await setDraftRemoved(groupId, false);
    return await getDraft(groupId) ?? draft;
  });
}

type Change = { parts?: PostPart[]; dueAt?: number };

async function sendChange(posts: Post[], channels: Channel[], { parts, dueAt }: Change) {
  // Buffer's docs don't say if a thread survives an edit that leaves it out, so a thread is always sent whole.
  const whole = posts.some((p) => p.more.length && !p.joined);
  const sent = parts ?? (whole ? partsOf(posts[0]) : null);
  const uploads = sent ? await uploadAll(channels, sent) : null;
  const changed = (post: Post) => {
    if (!parts) return {};
    const { caption, media, more } = fromParts(parts);
    return { caption, media, more, title: retitle(post, caption) };
  };
  for (const post of posts) {
    const { service = "", organizationId = "" } = channels.find((c) => c.id === post.channelId) ?? {};
    const uploaded = uploads?.get(organizationId);
    const thread = !post.joined && Math.max(post.more.length + 1, sent?.length ?? 0) > 1;
    const remote = await publisher.edit(post.bufferPostId ?? "", { service, dueAt, thread, parts: sent && uploaded ? forChannel(uploaded, sent, post.joined) : undefined });
    await patchPost(post.id, { ...fromRemote(remote), ...changed(post) });
  }
}

export async function updateScheduled(groupId: string, change: Change): Promise<Post[]> {
  return exclusive(groupId, async () => {
    const posts = await liveGroup(groupId);
    if (!posts.length || posts.some((p) => p.state !== "scheduled" || !p.bufferPostId)) throw new UserError("Only posts waiting in the queue can be changed.");
    if (change.dueAt !== undefined && !(change.dueAt > Date.now())) throw new UserError("Pick a time that hasn't passed yet.");
    const channels = (await listChannels()).filter((c) => posts.some((p) => p.channelId === c.id));
    const parts = change.parts && tidyParts(change.parts);
    if (change.dueAt !== undefined) checkFree(channels.map((c) => c.id), change.dueAt, (await listAllPosts()).filter((p) => p.groupId !== groupId));
    if (parts) for (const channel of channels) checkWords(channel, parts, posts.some((p) => p.channelId === channel.id && p.joined));
    await withBuffer(() => sendChange(posts, channels, { parts, dueAt: change.dueAt }));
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
      const uploads = await uploadAll([channel], partsOf(post));
      if (post.bufferPostId) await publisher.remove(post.bufferPostId).catch(() => undefined);
      await patchPost(post.id, { state: "sending", bufferPostId: null, error: null });
      return deliver(post, channel, uploads.get(channel.organizationId) ?? [], when);
    });
  });
}

export type Times = {
  /** Next free times, soonest first. */ free: number[]; taken: { at: number; title: string }[];
  ruleHours?: PostingHours | null; readerZone?: string | null;
};
export type ReadTimesOptions = { language?: string | null; formatId?: string | null; formatName?: string | null };

async function resolveFormatId(channel: ChannelName | null, options?: ReadTimesOptions): Promise<string | undefined> {
  if (options?.formatId) return options.formatId;
  if (!options?.formatName) return undefined;
  const wanted = options.formatName.toLowerCase();
  return (await listFormats()).find((f) => f.channel === channel && f.name.toLowerCase() === wanted)?.id;
}

async function matchingHours(channels: Channel[], options?: ReadTimesOptions) {
  const first = channels[0];
  if (!first?.productId) return null;
  const channel: ChannelName | null = isChannelName(first.service) && first.service !== "facebook" ? first.service : null;
  const [items, formatId] = await Promise.all([listMemory(first.productId), resolveFormatId(channel, options)]);
  const rule = pickHoursRule(items, channel, formatId, options?.language ?? undefined);
  if (!rule?.hours) return null;
  const zone = rule.hours.zone ?? (options?.language ? readerZone(options.language) : first.timezone);
  return { hours: rule.hours, zone };
}

/** Free and taken times on these channels. With a matching hours rule, keeps channel slots inside those hours (or one a day, 30 min in). */
export async function readTimes(channelIds: string[], except: string | null = null, options?: ReadTimesOptions): Promise<Times> {
  const channels = (await listChannels()).filter((c) => channelIds.includes(c.id));
  const waiting = (await listAllPosts()).filter((p) => (p.state === "scheduled" || p.state === "sending") && channelIds.includes(p.channelId) && p.groupId !== except);
  const now = Date.now();
  const busy = waiting.map((p) => p.dueAt);
  const slots = [...new Set(channels.flatMap((c) => channelSlots(c, now, now + 14 * 86_400_000)))].sort((a, b) => a - b);
  const match = await matchingHours(channels, options);
  const picked = match
    ? (() => {
        const inside = slots.filter((at) => inPostingHours(at, match.hours, match.zone));
        return inside.length ? freeSlots(inside, busy) : freeSlots(dailyWindowSlots(now, 14, match.hours, match.zone), busy);
      })()
    : freeSlots(slots, busy);
  return {
    free: picked.slice(0, 12),
    taken: waiting.flatMap((p) => (p.dueAt === null ? [] : { at: p.dueAt, title: p.title || p.caption.split("\n")[0] })),
    ...(match && { ruleHours: match.hours, readerZone: match.zone }),
  };
}
