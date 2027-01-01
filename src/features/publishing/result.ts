import { countText } from "@/lib/count";
import { postsNeeded, resultDays, resultOf, verdictOf, type PostResult } from "@/lib/post-result";
import { partsOf } from "@/lib/thread";
import type { Channel, Post } from "@/lib/types";
import { dayKey, formatDay, formatTime } from "@/lib/when";
import { listFormats } from "@/server/db/create";
import { listMetricDays } from "@/server/db/posts";
import { channelNames, type PostGroup } from "./groups";

type Around = { posts: Post[]; channels: Channel[]; zone: string; now: number; /** The product's Socials address. */ home: string };

/** What was counted, and what it is next to. Never says "after 3 days" when a number is from later. */
export function resultNotes({ normal, of, atThreeDays }: PostResult): string[] {
  const counted = `Likes, replies, reposts and quotes ${atThreeDays ? `after ${resultDays} days` : "so far"}. Not installs or sales.`;
  if (normal !== null) return [counted, `Normal is the middle of your last ${of} posts.`];
  return [counted, `You have ${of} ${of === 1 ? "post" : "posts"} so far. After ${postsNeeded}, Tentacle can say what’s normal for you.`];
}

/** One next step: repeat what did better, or try something else. */
export function nextStep(better: boolean, early: boolean, formatId: string | null, home: string) {
  const other = { label: "Try a different format", href: `${home}/formats` };
  if (early) return { hint: "Trying a few formats now tells you more than repeating one.", next: other };
  if (!better) return { hint: "One post is a hint, not proof. Another format tells you more.", next: other };
  const again = formatId ? { label: "Write another like this", href: `${home}/queue?compose=new&format=${encodeURIComponent(formatId)}` } : { label: "Write another post", href: `${home}/queue?compose=new` };
  return { hint: "One post is a hint, not proof. A second one tells you more.", next: again };
}

/** How a Threads post did, once it has been out for a few days. Null when it is too new or nothing was counted. */
export async function loadResult(group: PostGroup, { posts, channels, zone, now, home }: Around) {
  const post = group.posts.find((p) => channels.some((c) => c.id === p.channelId && c.service === "threads"));
  if (!post?.sentAt) return null;
  const [days, formats] = await Promise.all([listMetricDays(post.productId), listFormats()]);
  const result = resultOf(post, posts, days, now);
  if (!result) return null;
  const verdict = verdictOf(result);
  const { views, likes, replies } = post.metrics;
  const numbers = [views !== undefined && countText(views, "view"), likes !== undefined && countText(likes, "like"), replies !== undefined && countText(replies, "reply", "replies")].filter(Boolean).join(" · ");
  const ago = Math.floor((now - post.sentAt) / 86_400_000);
  return {
    title: verdict.title, count: result.count, normal: result.normal, notes: resultNotes(result),
    sent: `Went out ${formatDay(dayKey(post.sentAt, zone))} at ${formatTime(post.sentAt, zone)} · ${channelNames([post.channelId], channels)} · ${ago} days ago`,
    post: { text: post.caption.trim(), parts: partsOf(post).length, media: post.media[0], numbers: numbers || undefined, href: post.url ?? undefined },
    ...nextStep(verdict.better, result.normal === null, formats.find((f) => f.channel === "threads" && f.name === post.formatName)?.id ?? null, home),
  };
}
