import type { ChannelName } from "./channels";
import type { MemoryItem, MemoryPart } from "./types";

export type PlaceStats = { goodScore: number; removedPct: number };

/** From reddit-research, December 2026. Keyed by lowercased subreddit name. */
export const placeStats: Record<string, PlaceStats> = {
  "r/iosapps": { goodScore: 20, removedPct: 50 },
  "r/productivityapps": { goodScore: 6, removedPct: 18 },
  "r/buildinpublic": { goodScore: 4, removedPct: 11 },
};

export const placeStatsFor = (name: string): PlaceStats | null =>
  placeStats[name.trim().toLowerCase()] ?? null;

/** Fixed, uneditable platform rule shown at the end of a channel's Rules card. */
export const channelFixedRules: Partial<Record<ChannelName, { text: string; caption: string }>> = {
  youtube: { text: "Title up to 100 characters", caption: "YouTube limit" },
  x: { text: "280 characters", caption: "X limit" },
  threads: { text: "500 characters and 5 links at most", caption: "Threads limit" },
};

/** Accepts "r/cats" or "cats" and returns "r/cats", or null if invalid. */
export function normalizeSubreddit(input: string): string | null {
  const clean = input.trim().replace(/^\/?r\//i, "");
  return /^[A-Za-z0-9_]{2,21}$/.test(clean) ? `r/${clean}` : null;
}

type StarterSpec = { scope?: string[]; hours?: MemoryItem["hours"]; slug: string; channel: ChannelName; part: MemoryPart; text: string; evidence: string };

const starterId = (productId: string, channel: ChannelName, slug: string) =>
  `starter:${productId}:${channel}:${slug}`;

export function starterWritingFor(productId: string, productName: string): MemoryItem[] {
  const specs: StarterSpec[] = [
    { slug: "wrong-plainly", channel: "threads", part: "hook", text: "Something you got wrong, said plainly", evidence: "No result yet" },
    { slug: "real-number", channel: "threads", part: "hook", text: "A real number, then what happened behind it", evidence: "2.5× a normal post, on 4 of 5 accounts" },
    { slug: "narrow-question", channel: "threads", part: "hook", text: "A narrow question people can answer in a line", evidence: "No result yet" },
    { slug: "short-list", channel: "threads", part: "hook", text: "A plain line that opens a short list", scope: ["starter-thread"], evidence: "6.5× a normal post, but only 21 posts" },
    { slug: "open-next", channel: "threads", part: "hook", text: "A first part that makes people open part 2", scope: ["starter-thread"], evidence: "3× a normal post, on 31 of 41 accounts" },
    { slug: "store-link", channel: "threads", part: "rule", text: "Put the store link in part 2", scope: ["starter-thread", "starter-confession", "starter-screenshot"], evidence: "Keeps part 1 about the story" },
    { slug: "quote-cards", channel: "threads", part: "rule", text: "No quote cards", evidence: "0.75× a normal post, better on only 2 of 11 accounts" },
    { slug: "evening", channel: "threads", part: "rule", text: "Post between 6 and 9 pm", hours: { from: "18:00", to: "21:00", zone: null }, evidence: "1.3× a normal post" },
    { slug: "plain-words", channel: "youtube", part: "hook", text: "What it does, in plain words", evidence: "Not studied" },
    { slug: "needs-video", channel: "youtube", part: "rule", text: "Every post needs a video", evidence: "Not studied" },
    { slug: "one-action", channel: "youtube", part: "rule", text: "One action per video", scope: ["starter-youtube-screenshot"], evidence: "Not studied" },
    { slug: "real-question", channel: "reddit", part: "hook", text: `A real question about the problem ${productName} solves`, evidence: "Likely helps, 94 posts" },
    { slug: "one-plain-thing", channel: "reddit", part: "hook", text: "One plain, odd or useful thing, said in a sentence", evidence: "From titles that won, not tested" },
    { slug: "real-number-one-thing", channel: "reddit", part: "hook", text: "A real number, and the one thing that got you there", evidence: "Not tested" },
    { slug: "read-rules", channel: "reddit", part: "rule", text: "Read the subreddit’s rules the same day", evidence: "Many remove promo posts" },
    { slug: "say-you-make-it", channel: "reddit", part: "rule", text: "Say you make the app", evidence: "Starter" },
    { slug: "no-feedback-wanted", channel: "reddit", part: "rule", text: "No “feedback wanted” or “thoughts?” in the title", evidence: "Did slightly worse for apps" },
    { slug: "r-iosapps", channel: "reddit", part: "place", text: "r/iosapps", evidence: "Starter" },
    { slug: "r-productivityapps", channel: "reddit", part: "place", text: "r/ProductivityApps", evidence: "Starter" },
    { slug: "r-buildinpublic", channel: "reddit", part: "place", text: "r/buildinpublic", evidence: "Starter" },
  ];
  return specs.map((s, i) => ({
    id: starterId(productId, s.channel, s.slug),
    productId,
    part: s.part,
    channel: s.channel,
    text: s.text,
    evidence: s.evidence, scope: s.scope ?? null, hours: s.hours ?? null,
    createdAt: i + 1,
  }));
}
