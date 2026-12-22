import "server-only";
import type { Post } from "@/lib/types";
import { all, json } from "./db";
import { listPosts } from "./db/posts";

/** Total views a post had on one day, as Buffer reported it. */
export type Snapshot = { postId: string; day: string; views: number };
/** `now` is when this was read, so one screen never mixes two moments. */
export type Activity = { posts: Post[]; snapshots: Snapshot[]; now: number };

/** Everything that went out for these products, with the views Buffer reported per day. */
export async function getActivity(productIds: string[]): Promise<Activity> {
  if (!productIds.length) return { posts: [], snapshots: [], now: Date.now() };
  const [posts, rows] = await Promise.all([
    Promise.all(productIds.map((id) => listPosts(id, ["published"]))),
    all(`SELECT m.post_id, m.day, m.metrics FROM metric_day m JOIN post p ON p.id = m.post_id
         WHERE p.state = 'published' AND p.product_id IN (${productIds.map(() => "?").join(",")}) ORDER BY m.day`, productIds),
  ]);
  const snapshots = rows.flatMap((r) => {
    const { views } = json<Post["metrics"]>(r.metrics);
    return views === undefined ? [] : [{ postId: String(r.post_id), day: String(r.day), views }];
  });
  return { posts: posts.flat(), snapshots, now: Date.now() };
}
