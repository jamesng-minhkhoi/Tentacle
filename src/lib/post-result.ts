import { languageLabel } from "./languages";
import type { Post } from "./types";

const day = 86_400_000;
export const resultDays = 3;
/** How many finished posts it takes before "your normal post" means anything. */
export const postsNeeded = 10;
const compared = 12;

export type MetricDay = { postId: string; day: string; metrics: Post["metrics"] };
export type PostResult = {
  count: number; /** Middle of the last posts, or null while there are too few. */ normal: number | null; /** How many posts it was compared with. */ of: number;
  /** All numbers are from about 3 days after posting. False: some are what those posts have by now. */ atThreeDays: boolean;
};

const reactions = (m: Post["metrics"]) => {
  const values = [m.likes, m.replies, m.reposts, m.quotes].filter((v) => v !== undefined);
  return values.length ? values.reduce((a, b) => a + b, 0) : null;
};

/** Reactions about 3 days in. Posts from before Tentacle only have what they reached by now. */
function countOf(post: Post, days: MetricDay[]): { count: number; exact: boolean } | null {
  const target = (post.sentAt ?? 0) + resultDays * day;
  const near = days.filter((d) => d.postId === post.id).map((d) => ({ away: Math.abs(Date.parse(`${d.day}T12:00:00Z`) - target), count: reactions(d.metrics) }))
    .filter((d) => d.count !== null && d.away <= 1.5 * day).toSorted((a, b) => a.away - b.away)[0];
  if (near) return { count: near.count ?? 0, exact: true };
  const now = reactions(post.metrics);
  return now === null ? null : { count: now, exact: false };
}

export function median(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** How a post did next to the same channel's other recent posts. Null while it is too new, or when nothing was counted. */
export function resultOf(post: Post, posts: Post[], days: MetricDay[], now: number): PostResult | null {
  const finished = (p: Post) => p.state === "published" && p.sentAt !== null && now - p.sentAt >= resultDays * day;
  const mine = finished(post) ? countOf(post, days) : null;
  if (!mine) return null;
  const others = posts.filter((p) => p.id !== post.id && p.channelId === post.channelId && finished(p)).toSorted((a, b) => (b.sentAt ?? 0) - (a.sentAt ?? 0))
    .flatMap((p) => countOf(p, days) ?? []).slice(0, compared);
  const enough = others.length + 1 >= postsNeeded;
  return { count: mine.count, normal: enough ? median(others.map((o) => o.count)) : null, of: enough ? others.length : others.length + 1, atThreeDays: [mine, ...(enough ? others : [])].every((c) => c.exact) };
}

export type Verdict = { title: string; /** Whether repeating it is the sensible next step. */ better: boolean };

/** Said in words first. The numbers sit under it. */
export function verdictOf({ count, normal }: Pick<PostResult, "count" | "normal">): Verdict {
  if (normal === null) return { title: "Too early to tell.", better: false };
  const end = "likes and replies as your normal post.";
  if (normal === 0) return count ? { title: "This post got more likes and replies than your normal post.", better: true } : { title: `This post got about as many ${end}`, better: false };
  const ratio = count / normal;
  if (ratio >= 2.25) return { title: `This post got ${Number(ratio.toFixed(1))} times as many ${end}`, better: true };
  if (ratio >= 1.8) return { title: `This post got twice as many ${end}`, better: true };
  if (ratio >= 1.2) return { title: "This post got more likes and replies than your normal post.", better: true };
  if (ratio >= 0.8) return { title: `This post got about as many ${end}`, better: false };
  return { title: "This post got fewer likes and replies than your normal post.", better: false };
}

export type CompareBy = "language" | "format" | "hook";
export type CompareRow = { key: string | null; label: string; posts: number; medianViews: number | null; note: string | null };
export const compareMinPosts = 5;

const groupKey = (post: Post, by: CompareBy) => (by === "language" ? post.language ?? null : by === "format" ? post.formatName ?? null : post.hook ?? null);
const groupLabel = (key: string | null, by: CompareBy) => {
  if (key) return by === "language" ? languageLabel(key) : key;
  return by === "language" ? "Not labelled" : by === "format" ? "No format" : "No hook";
};

/** Groups published posts by language, format or hook, with median views when at least 5 posts have views. */
export function comparePosts(posts: Post[], by: CompareBy): CompareRow[] {
  const groups = new Map<string | null, Post[]>();
  for (const post of posts) {
    const key = groupKey(post, by);
    const list = groups.get(key);
    if (list) list.push(post);
    else groups.set(key, [post]);
  }
  return [...groups.entries()].map(([key, list]): CompareRow => {
    const views = list.flatMap((p) => (p.metrics.views === undefined ? [] : [p.metrics.views]));
    const enough = views.length >= compareMinPosts;
    const medianViews = enough ? median(views) : null;
    const note = enough ? null : list.length >= compareMinPosts && !views.length ? "no views yet" : "too few to compare";
    return { key, label: groupLabel(key, by), posts: list.length, medianViews, note };
  }).sort((a, b) => (b.medianViews ?? -1) - (a.medianViews ?? -1) || b.posts - a.posts || a.label.localeCompare(b.label));
}
