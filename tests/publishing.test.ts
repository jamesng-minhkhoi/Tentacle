import { expect, test } from "bun:test";
import { failureText, groupPosts, queueDays } from "@/features/publishing/groups";
import { monthPost, monthSummary, sentPost } from "@/features/publishing/month";
import type { Channel, Post } from "@/lib/types";

const channel = (id: string, service: string): Channel => ({
  id, organizationId: "o", service, name: id, displayName: id, avatarUrl: null, productId: "p", timezone: "UTC", disconnected: false, queuePaused: false,
  schedule: [{ day: "thu", times: ["09:00", "18:30"], paused: false }],
});
const channels = [channel("a", "threads"), channel("b", "tiktok")];
const now = Date.parse("2026-12-17T08:00Z");
const post = (part: Partial<Post>): Post => ({
  id: "1", groupId: "g", productId: "p", channelId: "a", title: "", caption: "first line\nrest", media: [], more: [], joined: false, formatName: null, state: "scheduled", bufferPostId: null,
  dueAt: null, sentAt: null, error: null, url: null, metrics: {}, metricsAt: null, createdAt: 0, ...part,
});

test("posts written together are one row, and one failure marks it", () => {
  const [group, ...rest] = groupPosts([post({}), post({ id: "2", channelId: "b", state: "failed", error: "Too big." })], channels);
  expect(rest).toEqual([]);
  expect(group).toMatchObject({ state: "failed", title: "first line", channels: "Threads, TikTok" });
  expect(failureText(group, channels)).toBe("TikTok: Too big.");
});

test("each time shows once: a post on any channel takes the slot", () => {
  const at = Date.parse("2026-12-17T09:00Z");
  const items = (posts: Post[]) => queueDays(groupPosts(posts, channels), channels, now, "UTC")[0][1];
  expect(items([post({ dueAt: at })]).map((i) => Boolean(i.group))).toEqual([true, false]);
  expect(items([]).map((i) => Boolean(i.group))).toEqual([false, false]);
});

test("unknown numbers are a dash, reported zeros stay zero", () => {
  const values = (part: Partial<Post>) => sentPost(groupPosts([post({ state: "published", sentAt: now, ...part })], channels)[0], channels, "UTC").numbers.map((n) => `${n.value} ${n.label}`);
  expect(values({ metrics: { likes: 5 } })).toEqual(["— views", "— likes", "— replies"]);
  expect(values({ metricsAt: 1, metrics: { likes: 0, replies: 1200 } })).toEqual(["— views", "0 likes", "1,200 replies"]);
  expect(values({ metricsAt: 1, metrics: { views: 1, likes: 1, replies: 1 } })).toEqual(["1 view", "1 like", "1 reply"]);
});

test("the calendar sums up what was sent, and says what each post did", () => {
  const out = (id: string, views?: number) => post({ id, groupId: id, state: "published", sentAt: now, metricsAt: 1, metrics: views === undefined ? {} : { views } });
  const sum = (posts: Post[], month = "2026-12", at = now) => monthSummary(groupPosts(posts, channels), month, at, "UTC");
  expect(sum([out("1", 4200), out("2")])).toBe("2 sent this month · 4.2K views");
  expect(sum([out("1")])).toBe("1 sent this month");
  expect(sum([out("1", 1)], "2026-12", now + 30 * 86_400_000)).toBe("1 sent in December · 1 view");
  expect(sum([out("1", 1)], "2026-11")).toBeUndefined();
  const note = (p: Post) => monthPost(groupPosts([p], channels)[0], "UTC").note;
  expect([note(out("1", 4200)), note(out("1")), note(post({ dueAt: now })), note(post({ dueAt: now, state: "failed" }))]).toEqual(["4.2K", "—", "8:00", "Failed"]);
});
