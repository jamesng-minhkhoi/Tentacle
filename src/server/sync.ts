import "server-only";
import type { Post } from "@/lib/types";
import { getConnection, noteBuffer } from "./connections";
import { newId } from "./db";
import { insertPost, listAllPosts, patchPost, saveMetricDay } from "./db/posts";
import { getSetting, listChannels, setSetting } from "./db/products";
import { PublishError, publisher, type RemotePost } from "./publisher";

/** Buffer Free allows about 33 requests a day per channel, and its numbers change once a day. */
const syncEvery = 60 * 60_000;
const live: Post["state"][] = ["sending", "scheduled", "failed", "published"];

/** Networks and link shorteners may change spacing and links, so compare the words only. */
const words = (value: string) => value.replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim();

/** Finds a post whose create call never got an answer. */
export function findLost(post: Post, remote: RemotePost[], known: Set<string>) {
  return remote.find((r) => r.channelId === post.channelId && !known.has(r.id) && r.createdAt >= post.createdAt - 120_000 && words(r.text) === words(post.caption));
}

export const fromRemote = (r: RemotePost) => ({
  state: r.state, bufferPostId: r.id, dueAt: r.dueAt, sentAt: r.sentAt, error: r.error, url: r.url,
});

async function update(post: Post, r: RemotePost) {
  // Words changed in Buffer show up here too. Metrics stop after 30 days, so an empty answer never erases old numbers.
  const metrics = r.metricsAt ? { metrics: r.metrics, metricsAt: r.metricsAt } : {};
  const changed = await patchPost(post.id, { ...fromRemote(r), caption: r.text || post.caption, ...metrics }, live);
  if (changed && r.metricsAt) await saveMetricDay(post.id, new Date(r.metricsAt).toISOString().slice(0, 10), r.metrics);
}

/** Failures from long ago are history, not something to act on. */
const worthShowing = (r: RemotePost) => r.state !== "failed" || (r.dueAt ?? r.createdAt) > Date.now() - 7 * 86_400_000;

/** A post made in Buffer itself: shown so its time slot isn't offered as free. */
async function adopt(r: RemotePost, productId: string) {
  const id = newId();
  await insertPost({
    id, groupId: `buffer-${r.id}`, productId, channelId: r.channelId, title: "", caption: r.text, media: [], formatName: null,
    ...fromRemote(r), metrics: r.metrics, metricsAt: r.metricsAt, createdAt: r.createdAt,
  });
}

async function syncOrganization(organizationId: string, products: Map<string, string>, before: Post[]) {
  const { posts, complete } = await publisher.list(organizationId, [...products.keys()]);
  const mine = before.filter((p) => products.has(p.channelId));
  const byRemoteId = new Map(mine.filter((p) => p.bufferPostId).map((p) => [p.bufferPostId, p]));
  const known = new Set(mine.flatMap((p) => p.bufferPostId ?? []));
  for (const post of mine.filter((p) => p.state === "sending" && !p.bufferPostId)) {
    const found = findLost(post, posts, known);
    if (found) { known.add(found.id); await update(post, found); }
  }
  // Rows added since the list was requested must not be mistaken for posts made in Buffer.
  const current = new Set((await listAllPosts()).flatMap((p) => p.bufferPostId ?? []));
  const waiting = (await listAllPosts()).filter((p) => p.state === "sending" && !p.bufferPostId);
  for (const r of posts) {
    const post = byRemoteId.get(r.id);
    if (post) await update(post, r);
    else if (worthShowing(r) && !known.has(r.id) && !current.has(r.id) && !waiting.some((p) => findLost(p, [r], known))) await adopt(r, products.get(r.channelId) ?? "");
  }
  if (!complete) return;
  const seen = new Set(posts.map((r) => r.id));
  for (const post of mine) {
    if (post.state === "scheduled" && post.bufferPostId && !seen.has(post.bufferPostId)) await patchPost(post.id, { state: "cancelled" }, ["scheduled"]);
  }
}

let running: Promise<void> | null = null;

async function syncNow() {
  const channels = (await listChannels()).filter((c) => c.productId);
  const before = await listAllPosts();
  for (const organizationId of new Set(channels.map((c) => c.organizationId))) {
    const products = new Map(channels.filter((c) => c.organizationId === organizationId).map((c) => [c.id, c.productId ?? ""]));
    await syncOrganization(organizationId, products, before);
  }
  await setSetting("synced-at", String(Date.now()));
  await noteBuffer(null);
}

/** Pulls status and metrics. Skips when synced recently unless `force`. Never throws: reports stale instead. */
export async function syncPosts({ force = false } = {}): Promise<{ syncedAt: number | null; error: string | null }> {
  const last = Number(await getSetting("synced-at")) || null;
  if ((await getConnection()).state === "not-connected") return { syncedAt: last, error: null };
  if (!force && last && Date.now() - last < syncEvery) return { syncedAt: last, error: null };
  try {
    running ??= syncNow().finally(() => { running = null; });
    await running;
    return { syncedAt: Date.now(), error: null };
  } catch (error) {
    if (!(error instanceof PublishError)) console.error(error);
    if (error instanceof PublishError) await noteBuffer(error);
    return { syncedAt: last, error: error instanceof PublishError ? error.message : "Couldn't check Buffer." };
  }
}
