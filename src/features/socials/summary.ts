import type { Activity } from "@/server/activity";
import { averageViews, compact, countIn, countTrend, dayKeys, full, percentTrend, series, sumDays, toPieces, viewsByDay, viewsIn } from "./insights";

export const postTitle = (post: { title: string; caption: string }) => post.title || post.caption.split("\n")[0] || "Picture post";

/** The period in the address, or the default when it is missing or not one we offer. */
export function readPeriod(value: string | string[] | undefined, options: number[], fallback: number) {
  const n = Number(value);
  return options.includes(n) ? n : fallback;
}

const sparks = 8;

/** The numbers on top of Home, a product and Socials: this period, its trend, and the 8 periods before it. */
export function statsFor({ posts, snapshots, now }: Activity, size = 7) {
  const than = size === 7 ? "last week" : `the ${size} days before`;
  const pieces = toPieces(posts);
  const days = viewsByDay(posts, snapshots, now);
  const [current, before] = [dayKeys(now, size), dayKeys(now, size, size)];
  const nothing = pieces.length ? null : { note: "Nothing sent yet", tone: "flat" as const };
  const views = viewsIn(posts, days, current);
  const average = averageViews(pieces, current);
  const viewTrend = percentTrend(views, viewsIn(posts, days, before), than);
  const averageTrend = percentTrend(average, averageViews(pieces, before), than);
  const count = countIn(pieces, current);
  const postTrend = countTrend(count, countIn(pieces, before), than);
  return {
    views: { value: views === null ? null : compact(views), note: viewTrend.text, tone: viewTrend.tone, points: series(now, sparks, size, (k) => sumDays(days, k)), ...nothing },
    posts: { value: String(count), note: postTrend.text, tone: postTrend.tone, points: series(now, sparks, size, (k) => countIn(pieces, k)), ...nothing },
    average: { value: average === null ? null : full(average), note: averageTrend.text, tone: averageTrend.tone, points: series(now, sparks, size, (k) => averageViews(pieces, k) ?? 0), ...nothing },
  };
}
