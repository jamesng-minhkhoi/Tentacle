import { expect, test } from "bun:test";
import { failureText, groupPosts, metricsText, queueDays } from "@/features/publishing/groups";
import type { Channel, Post } from "@/lib/types";

const channel = (id: string, service: string): Channel => ({
  id, organizationId: "o", service, name: id, displayName: id, avatarUrl: null, productId: "p", timezone: "UTC", disconnected: false, queuePaused: false,
  schedule: [{ day: "thu", times: ["09:00", "18:30"], paused: false }],
});
const channels = [channel("a", "threads"), channel("b", "tiktok")];
const now = Date.parse("2026-12-17T08:00Z");
const post = (part: Partial<Post>): Post => ({
  id: "1", groupId: "g", productId: "p", channelId: "a", title: "", caption: "first line\nrest", media: [], formatName: null, state: "scheduled", bufferPostId: null,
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
  expect(metricsText([post({ metrics: { likes: 5 } })])).toBe("— views · — likes · — replies");
  expect(metricsText([post({ metricsAt: 1, metrics: { likes: 0, replies: 1200 } })])).toBe("— views · 0 likes · 1.2K replies");
  expect(metricsText([post({ metricsAt: 1, metrics: { views: 1, likes: 1, replies: 1 } })])).toBe("1 view · 1 like · 1 reply");
});
