import type { ChannelName } from "./channels";

/** Domain types shared by server and screens. Names follow docs/design-system/ontology.md. */
/** A part of Tentacle that a product can switch on or off. */
export type Module = "posts" | "website" | "mobile" | "development" | "revenue";

export type Product = {
  id: string; slug: string; name: string; folderPath: string;
  siteUrl: string | null; repoUrl: string | null; modules: Module[]; /** See product-icon.ts. */ icon: string | null;
  languages?: string[]; language?: string | null; appleCampaign?: string | null; createdAt: number;
};

/** Posting time rule window. A null zone means the reader's usual zone. */
export type PostingHours = { from: string; to: string; zone: string | null };

/** `days` holds local "HH:MM" times per weekday, in the channel's own timezone. */
export type PostingSlot = { day: "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun"; times: string[]; paused: boolean };

export type Channel = {
  id: string; organizationId: string; service: string; name: string; displayName: string; avatarUrl: string | null;
  productId: string | null; timezone: string; schedule: PostingSlot[]; disconnected: boolean; queuePaused: boolean;
};

export type AssetKind = "logo" | "art" | "screenshot" | "photo" | "recording" | "quote" | "moment";

export type Asset = {
  topic?: string | null; language?: string | null; versionOf?: string | null;
  id: string; productId: string; kind: AssetKind; name: string; file: string | null; mime: string | null;
  width: number | null; height: number | null; text: string | null; source: string; usedCount: number; createdAt: number;
};

/** One picture or clip on a post. `file` is a name inside the media folder, served at /media/<file>. */
export type MediaItem = { file: string; mime: string; width: number; height: number; alt?: string };

/** One post of a thread. `source` says where its words came from, like "from your answers". */
export type PostPart = { text: string; media: MediaItem[]; source?: string };

export type MemoryPart = "context" | "never" | "voice" | "voice-example" | "hook" | "rule" | "place";
export type MemoryItem = {
  topic?: string | null; scope?: string[] | null; languages?: string[] | null; hours?: PostingHours | null;
  id: string; productId: string; part: MemoryPart; channel: ChannelName | null; text: string; evidence: string; createdAt: number;
};

export type FormatType = "thread" | "apps" | "question" | "confession" | "build-in-public" | "screenshot" | "opinion";

export type FormatPart = { id: string; place: string; label: string; hint: string; example: string };

export type Format = {
  parts?: FormatPart[] | null; edited?: boolean; languages?: string[] | null;
  /** Example words by language code, then part id. */ examples?: Record<string, Record<string, string>> | null;
  id: string; name: string; type: FormatType; channel: ChannelName; example: string; why: string; hasImage: boolean;
  source: string; createdAt: number;
};

/** `more` holds the parts after the first. `asks` has the question behind each [blank]. */
export type Variant = { id: string; name: string; why: string; text: string; more?: string[]; asks?: Record<string, string>; hook?: string | null; look?: string; media?: MediaItem[] };
export type RemixRoundName = "direction" | "hook" | "look";
export type RemixRound = { name: RemixRoundName; variants: Variant[]; pickedId: string | null; steering: string | null };
export type Learned = { part: "context" | "rule"; text: string; evidence: string };
/** What the owner told Tentacle for a maker story. `number` is null when they wrote it without one. */
export type Story = { number: string | null; source: string | null; text: string };
export type RemixBrief = {
  story: Story | null; /** Filled blanks, by the words inside the brackets. */ answers: Record<string, string>;
  /** Words in the options that state a saved fact, and where that fact came from. */ facts: { words: string; from: string }[];
  /** What the draft looked like when Remix last wrote it, so a draft edited by hand is left alone. */ kept: string | null;
  language?: string | null; hook?: string | null;
};
export type RemixSession = {
  id: string; productId: string; formatId: string; assetId: string | null; rounds: RemixRound[]; learned: Learned[];
  draftId: string | null; brief: RemixBrief; createdAt: number; updatedAt: number;
};

/** `caption` and `media` are the first part. `more` holds the rest of a thread. */
export type Draft = {
  id: string; productId: string; title: string; caption: string; media: MediaItem[]; source: string | null; more: PostPart[]; channelIds: string[];
  /** Channels that get every part as one post, because they can't post a thread. */ joined: string[];
  formatName: string | null; language?: string | null; hook?: string | null; remixId: string | null; createdAt: number; updatedAt: number;
};

/** `sending`: handed to Buffer, answer not confirmed yet. Must be reconciled before any retry. */
export type PostState = "sending" | "scheduled" | "published" | "failed" | "cancelled";

/** One post on one channel. Posts written together share a `groupId` and show as one row. */
export type Post = {
  id: string; groupId: string; productId: string; channelId: string; title: string; caption: string; media: MediaItem[];
  /** Parts after the first, and whether this channel got them all as one post. */ more: PostPart[]; joined: boolean;
  formatName: string | null; language?: string | null; hook?: string | null; state: PostState; bufferPostId: string | null; dueAt: number | null; sentAt: number | null;
  error: string | null; url: string | null; metrics: Partial<Record<MetricType, number>>; metricsAt: number | null; createdAt: number;
};

export type MetricType = "views" | "likes" | "replies" | "reposts" | "quotes" | "shares";

export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };
