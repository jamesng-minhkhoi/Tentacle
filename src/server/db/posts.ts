import "server-only";
import type { Draft, Post, PostState } from "@/lib/types";
import { all, json, num, one, run, text, type Row } from ".";

const toDraft = (r: Row): Draft => ({
  id: String(r.id), productId: String(r.product_id), title: String(r.title), caption: String(r.caption), media: json(r.media),
  source: text(r.source), more: json(r.more), joined: json(r.joined),
  channelIds: json(r.channel_ids), formatName: text(r.format_name), language: text(r.language), hook: text(r.hook),
  createdAt: Number(r.created_at), updatedAt: Number(r.updated_at),
});

export const listDrafts = async (productId: string) =>
  (await all("SELECT * FROM draft WHERE product_id = ? AND removed_at IS NULL ORDER BY updated_at DESC", [productId])).map(toDraft);

export async function getDraft(id: string) {
  const row = await one("SELECT * FROM draft WHERE id = ?", [id]);
  return row && toDraft(row);
}

export const insertDraft = (d: Draft) => ({
  sql: `INSERT INTO draft (id, product_id, title, caption, media, channel_ids, format_name, language, hook, created_at, updated_at, source, more, joined) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  args: [d.id, d.productId, d.title, d.caption, JSON.stringify(d.media), JSON.stringify(d.channelIds), d.formatName, d.language ?? null, d.hook ?? null, d.createdAt, d.updatedAt,
      d.source, JSON.stringify(d.more), JSON.stringify(d.joined)],
});

export const saveDraft = (d: Draft) => {
  const { sql, args } = insertDraft(d);
  return run(sql + ` ON CONFLICT(id) DO UPDATE SET title=excluded.title, caption=excluded.caption, media=excluded.media, channel_ids=excluded.channel_ids,
     source=excluded.source, more=excluded.more, joined=excluded.joined, format_name=excluded.format_name, language=excluded.language, hook=excluded.hook, updated_at=excluded.updated_at`, args);
};

export const setDraftRemoved = (id: string, removed: boolean) =>
  run("UPDATE draft SET removed_at = ? WHERE id = ?", [removed ? Date.now() : null, id]);

const toPost = (r: Row): Post => ({
  id: String(r.id), groupId: String(r.group_id), productId: String(r.product_id), channelId: String(r.channel_id), title: String(r.title),
  caption: String(r.caption), media: json(r.media), more: json(r.more), joined: Boolean(num(r.joined)), formatName: text(r.format_name),
  language: text(r.language), hook: text(r.hook), state: String(r.state) as PostState,
  bufferPostId: text(r.buffer_post_id), dueAt: num(r.due_at), sentAt: num(r.sent_at), error: text(r.error), url: text(r.url),
  metrics: json(r.metrics), metricsAt: num(r.metrics_at), createdAt: Number(r.created_at),
});

export const listPosts = async (productId: string, states: PostState[]) =>
  (await all(
    `SELECT * FROM post WHERE product_id = ? AND state IN (${states.map(() => "?").join(",")}) ORDER BY COALESCE(sent_at, due_at, created_at)`,
    [productId, ...states],
  )).map(toPost);

export const listAllPosts = async () => (await all("SELECT * FROM post ORDER BY COALESCE(sent_at, due_at, created_at)")).map(toPost);

export async function getPost(id: string) {
  const row = await one("SELECT * FROM post WHERE id = ?", [id]);
  return row && toPost(row);
}

export const listGroup = async (groupId: string) => (await all("SELECT * FROM post WHERE group_id = ?", [groupId])).map(toPost);

export const insertPost = (p: Post) =>
  run(
    `INSERT INTO post (id, group_id, product_id, channel_id, title, caption, media, format_name, language, hook, state, buffer_post_id, due_at, sent_at, error, url, metrics, metrics_at, created_at, more, joined)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [p.id, p.groupId, p.productId, p.channelId, p.title, p.caption, JSON.stringify(p.media), p.formatName, p.language ?? null, p.hook ?? null, p.state, p.bufferPostId, p.dueAt,
      p.sentAt, p.error, p.url, JSON.stringify(p.metrics), p.metricsAt, p.createdAt, JSON.stringify(p.more), Number(p.joined)],
  );

export type PostPatch = Partial<Pick<Post, "title" | "caption" | "media" | "more" | "state" | "bufferPostId" | "dueAt" | "sentAt" | "error" | "url" | "metrics" | "metricsAt" | "language" | "hook">>;
const columns: Record<keyof PostPatch, string> = {
  title: "title", caption: "caption", media: "media", more: "more", state: "state", bufferPostId: "buffer_post_id", dueAt: "due_at", sentAt: "sent_at",
  error: "error", url: "url", metrics: "metrics", metricsAt: "metrics_at", language: "language", hook: "hook",
};

/** With `from`, only updates while the post is still in one of those states. Returns false when it lost the race. */
export async function patchPost(id: string, patch: PostPatch, from?: PostState[]): Promise<boolean> {
  const keys = Object.keys(patch) as (keyof PostPatch)[];
  const values = keys.map((k) => (k === "media" || k === "more" || k === "metrics" ? JSON.stringify(patch[k]) : (patch[k] as string | number | null)));
  const guard = from ? ` AND state IN (${from.map(() => "?").join(",")})` : "";
  return (await run(`UPDATE post SET ${keys.map((k) => `${columns[k]} = ?`).join(", ")} WHERE id = ?${guard}`, [...values, id, ...(from ?? [])])) > 0;
}

export const saveMetricDay = (postId: string, day: string, metrics: Post["metrics"]) =>
  run("INSERT INTO metric_day (post_id, day, metrics) VALUES (?,?,?) ON CONFLICT(post_id, day) DO UPDATE SET metrics = excluded.metrics", [postId, day, JSON.stringify(metrics)]);

/** Saved numbers by day for these posts, oldest first. */
export async function listMetricDays(productId: string): Promise<{ postId: string; day: string; metrics: Post["metrics"] }[]> {
  const rows = await all("SELECT m.* FROM metric_day m JOIN post p ON p.id = m.post_id WHERE p.product_id = ? ORDER BY m.day", [productId]);
  return rows.map((r) => ({ postId: String(r.post_id), day: String(r.day), metrics: json(r.metrics) }));
}
