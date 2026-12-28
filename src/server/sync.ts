import "server-only";
import { languageOf } from "@/lib/languages";
import { outgoing, partsOf } from "@/lib/thread";
import type { Post } from "@/lib/types";
import { getConnection, noteBuffer } from "./connections";
import { newId } from "./db";
import { insertPost, listAllPosts, patchPost, saveMetricDay } from "./db/posts";
import { getSetting, listChannels, setSetting } from "./db/products";
import { freshFor } from "./freshness";
import { withLock } from "./lock";
import { PublishError, publisher, type RemotePost } from "./publisher";

const live: Post["state"][] = ["sending", "scheduled", "failed", "published"];

/** Networks and link shorteners may change spacing and links, so compare the words only. */
const words = (value: string) => value.replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim();

/** The first words Buffer has for this post. */
const sentWords = (post: Post) => words(outgoing(partsOf(post), post.joined)[0].text);

/** Finds a post whose create call never got an answer. */
export function findLost(post: Post, remote: RemotePost[], known: Set<string>) {
  return remote.find((r) => r.channelId === post.channelId && !known.has(r.id) && r.createdAt >= post.createdAt - 120_000 && words(r.text) === sentWords(post));
}

export const fromRemote = (r: RemotePost) => ({
  state: r.state, bufferPostId: r.id, dueAt: r.dueAt, sentAt: r.sentAt, error: r.error, url: r.url,
});

/** Words changed in Buffer. A post joined into one can't be cut into parts again, so it keeps its own. */
function changedWords(post: Post, r: RemotePost): Partial<Pick<Post, "caption" | "more">> {
  if (post.joined && post.more.length) return {};
  const same = r.thread?.length === post.more.length + 1;
  return { caption: r.text || post.caption, ...(same && post.more.length && { more: post.more.map((p, i) => ({ ...p, text: r.thread?.[i + 1] || p.text })) }) };
}

async function update(post: Post, r: RemotePost) {
  // Metrics stop after 30 days, so an empty answer never erases old numbers.
  const metrics = r.metricsAt ? { metrics: r.metrics, metricsAt: r.metricsAt } : {};
  const changed = await patchPost(post.id, { ...fromRemote(r), ...changedWords(post, r), ...metrics }, live);
  if (changed && r.metricsAt) await saveMetricDay(post.id, new Date(r.metricsAt).toISOString().slice(0, 10), r.metrics);
}

/** Failures from long ago are history, not something to act on. */
const worthShowing = (r: RemotePost) => r.state !== "failed" || (r.dueAt ?? r.createdAt) > Date.now() - 7 * 86_400_000;

/** A post made in Buffer itself: shown so its time slot isn't offered as free. */
async function adopt(r: RemotePost, productId: string) {
  const id = newId();
  const more = (r.thread ?? []).slice(1).map((text) => ({ text, media: [] }));
  await insertPost({
    id, groupId: `buffer-${r.id}`, productId, channelId: r.channelId, title: "", caption: r.text, media: [], more, joined: false,
    formatName: null, language: languageOf([r.text, ...more.map((p) => p.text)].join("\n")), hook: null,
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

/** The app and the command never check at once. Whoever waited uses what the other one just saved. */
const takeTurn = (last: number | null) => withLock("sync", async () => {
  if ((Number(await getSetting("synced-at")) || null) === last) await syncNow();
}, { wait: 60_000, busy: "Tentacle is already checking Buffer." });

/** Pulls status and metrics. Skips when synced recently unless `force`. Never throws: reports stale instead. */
export async function syncPosts({ force = false } = {}): Promise<{ syncedAt: number | null; error: string | null }> {
  const last = Number(await getSetting("synced-at")) || null;
  if ((await getConnection()).state === "not-connected") return { syncedAt: last, error: null };
  if (!force && last && Date.now() - last < freshFor.buffer) return { syncedAt: last, error: null };
  try {
    running ??= takeTurn(last).finally(() => { running = null; });
    await running;
    return { syncedAt: Date.now(), error: null };
  } catch (error) {
    if (!(error instanceof PublishError)) console.error(error);
    if (error instanceof PublishError) await noteBuffer(error);
    return { syncedAt: last, error: error instanceof PublishError ? error.message : "Couldn't check Buffer." };
  }
}
