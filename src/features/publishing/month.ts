import { countText } from "@/lib/count";
import { partsOf } from "@/lib/thread";
import type { Channel } from "@/lib/types";
import { dayKey, formatDay, formatTime, monthName } from "@/lib/when";
import { channelNames, totalOf, type PostGroup } from "./groups";

/** "10 sent this month · 28.2K views". Views are left out when no post reported any. */
export function monthSummary(groups: PostGroup[], month: string, now: number, zone: string) {
  const sent = groups.filter((g) => g.state === "published" && g.at !== null && dayKey(g.at, zone).startsWith(month));
  if (!sent.length) return undefined;
  const views = totalOf(sent.flatMap((g) => g.posts), "views");
  const when = dayKey(now, zone).startsWith(month) ? "this month" : `in ${monthName(month)}`;
  return [`${sent.length} sent ${when}`, views === null ? null : countText(views, "view")].filter(Boolean).join(" · ");
}

/** What the calendar shows for one post: a line under the picture, and the full story in words. */
export function monthPost(group: PostGroup, zone: string) {
  const time = group.at === null ? "Now" : formatTime(group.at, zone);
  if (group.state === "failed") return { note: "Failed", tone: "danger" as const, label: `${group.title}, didn’t go out at ${time}` };
  if (group.state !== "published") return { note: time, tone: "quiet" as const, label: `${group.title}, ${time}, ${group.channels}` };
  const views = totalOf(group.posts, "views");
  return {
    note: views === null ? "—" : countText(views), tone: views === null ? "quiet" as const : "strong" as const,
    label: `${group.title}, sent at ${time}, ${views === null ? "no views yet" : countText(views, "view")}`,
  };
}

/** A sent post opened from the calendar. A number nobody reported is a dash, never 0. */
export function sentPost(group: PostGroup, channels: Channel[], zone: string) {
  const { first, posts, at } = group;
  return {
    title: first.title || "Sent post", parts: partsOf(first).map((p) => p.text.trim()).filter(Boolean), media: first.media,
    sent: [`Sent ${at === null ? "" : `${formatDay(dayKey(at, zone))} at ${formatTime(at, zone)}`}`.trim(), group.channels].filter(Boolean).join(" · "),
    numbers: ([["views", "view"], ["likes", "like"], ["replies", "reply"]] as const).map(([name, one]) => {
      const total = totalOf(posts, name);
      return { label: total === 1 ? one : name, value: total === null ? "—" : total.toLocaleString("en-US") };
    }),
    links: posts.flatMap((p) => (p.url ? [{ label: `Open on ${channelNames([p.channelId], channels) || "the web"}`, href: p.url }] : [])),
  };
}
