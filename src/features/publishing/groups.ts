import { serviceLabel } from "@/lib/threads-limits";
import { channelSlots, freeSlots } from "@/lib/slots";
import type { Channel, Post, PostState } from "@/lib/types";
import { dayKey, localZone } from "@/lib/when";

/** Posts written together, shown as one row. */
export type PostGroup = {
  id: string; posts: Post[]; first: Post; state: PostState; at: number | null; title: string; channels: string;
};

const loudest: PostState[] = ["failed", "sending", "scheduled", "published", "cancelled"];
const firstLine = (text: string) => text.trim().split("\n")[0].slice(0, 80);

/** Days and times on a product's screens follow its first channel, which is Threads when it has one. */
export const productZone = (channels: Channel[]) => channels[0]?.timezone ?? localZone();

export const channelLabel = (channel: Channel, all: Channel[]) =>
  all.filter((c) => c.service === channel.service).length > 1 ? `${serviceLabel(channel.service)} ${channel.displayName || channel.name}` : serviceLabel(channel.service);

export const channelNames = (ids: string[], all: Channel[]) =>
  all.filter((c) => ids.includes(c.id)).map((c) => channelLabel(c, all)).join(", ");

export const titleOf = (post: { title: string; caption: string }) => post.title || firstLine(post.caption) || "Untitled";

/** `apart` keeps channels that ended differently as separate groups: one published, one failed. */
export function groupPosts(posts: Post[], channels: Channel[], { apart = false } = {}): PostGroup[] {
  const groups = new Map<string, Post[]>();
  for (const post of posts) {
    const key = apart ? `${post.groupId} ${post.state}` : post.groupId;
    groups.set(key, [...(groups.get(key) ?? []), post]);
  }
  return [...groups.values()].map((members) => {
    const state = loudest.find((s) => members.some((p) => p.state === s)) ?? "scheduled";
    const times = members.flatMap((p) => p.sentAt ?? p.dueAt ?? []);
    return {
      id: members[0].groupId, posts: members, first: members[0], state, at: times.length ? Math.min(...times) : null,
      title: titleOf(members[0]), channels: channelNames(members.map((p) => p.channelId), channels),
    };
  });
}

/** Why a post failed, naming the channel when there are several. */
export function failureText(group: PostGroup, channels: Channel[]) {
  const failed = group.posts.filter((p) => p.state === "failed");
  return failed.map((p) => `${group.posts.length > 1 ? `${channelNames([p.channelId], channels)}: ` : ""}${p.error ?? "Buffer didn't say why."}`).join(" ");
}

export type QueueItem = { at: number; group?: PostGroup };
const week = 7 * 86_400_000;

/** Posts and free times by day. A time with a post on any channel is taken, so each time shows once. */
export function queueDays(groups: PostGroup[], channels: Channel[], now: number, zone: string) {
  const posts = groups.flatMap((g) => g.posts);
  const free = new Set(channels.filter((c) => !c.disconnected).flatMap((c) => freeSlots(channelSlots(c, now, now + week), posts.map((p) => p.dueAt))));
  const items: QueueItem[] = [...[...free].map((at) => ({ at })), ...groups.flatMap((group) => (group.at === null ? [] : { at: group.at, group }))];
  const days = new Map<string, QueueItem[]>();
  for (const item of items.sort((a, b) => a.at - b.at)) {
    const key = dayKey(item.at, zone);
    days.set(key, [...(days.get(key) ?? []), item]);
  }
  return [...days];
}

/** "1.2K views · — likes". A number nobody reported is a dash, never 0. */
export function metricsText(posts: Post[]) {
  const short = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
  return ([["views", "view"], ["likes", "like"], ["replies", "reply"]] as const).map(([name, one]) => {
    const known = posts.flatMap((p) => (p.metricsAt === null ? [] : p.metrics[name] ?? []));
    const total = known.reduce((a, b) => a + b, 0);
    return `${known.length ? short.format(total) : "—"} ${known.length && total === 1 ? one : name}`;
  }).join(" · ");
}
