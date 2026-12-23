/** Domain types shared by server and screens. Names follow docs/design-system/ontology.md. */
/** A part of Tentacle that a product can switch on or off. */
export type Module = "posts" | "website" | "mobile" | "development" | "revenue";

export type Product = {
  id: string; slug: string; name: string; folderPath: string;
  siteUrl: string | null; repoUrl: string | null; modules: Module[]; /** See product-icon.ts. */ icon: string | null; createdAt: number;
};

/** `days` holds local "HH:MM" times per weekday, in the channel's own timezone. */
export type PostingSlot = { day: "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun"; times: string[]; paused: boolean };

export type Channel = {
  id: string; organizationId: string; service: string; name: string; displayName: string; avatarUrl: string | null;
  productId: string | null; timezone: string; schedule: PostingSlot[]; disconnected: boolean; queuePaused: boolean;
};

export type AssetKind = "logo" | "art" | "screenshot" | "photo" | "recording" | "quote" | "moment";

export type Asset = {
  id: string; productId: string; kind: AssetKind; name: string; file: string | null; mime: string | null;
  width: number | null; height: number | null; text: string | null; source: string; usedCount: number; createdAt: number;
};

/** One picture or clip on a post. `file` is a name inside the media folder, served at /media/<file>. */
export type MediaItem = { file: string; mime: string; width: number; height: number; alt?: string };

export type MemoryPart = "context" | "taste" | "voice" | "pick" | "pass" | "voice-example";
export type MemoryItem = { id: string; productId: string; part: MemoryPart; text: string; evidence: string; createdAt: number };

export type FormatType = "question" | "confession" | "build-in-public" | "screenshot" | "opinion";

export type Format = {
  id: string; name: string; type: FormatType; example: string; why: string; hasImage: boolean;
  source: string; createdAt: number;
};

export type Variant = { id: string; name: string; why: string; text: string; look?: string; media?: MediaItem[] };
export type RemixRoundName = "direction" | "hook" | "look";
export type RemixRound = { name: RemixRoundName; variants: Variant[]; pickedId: string | null; steering: string | null };
export type Learned = { part: "context" | "taste"; text: string; evidence: string };
export type RemixSession = {
  id: string; productId: string; formatId: string; assetId: string | null; rounds: RemixRound[]; learned: Learned[];
  draftId: string | null; createdAt: number; updatedAt: number;
};

export type Draft = {
  id: string; productId: string; title: string; caption: string; media: MediaItem[]; channelIds: string[];
  formatName: string | null; remixId: string | null; createdAt: number; updatedAt: number;
};

/** `sending`: handed to Buffer, answer not confirmed yet. Must be reconciled before any retry. */
export type PostState = "sending" | "scheduled" | "published" | "failed" | "cancelled";

/** One post on one channel. Posts written together share a `groupId` and show as one row. */
export type Post = {
  id: string; groupId: string; productId: string; channelId: string; title: string; caption: string; media: MediaItem[];
  formatName: string | null; state: PostState; bufferPostId: string | null; dueAt: number | null; sentAt: number | null;
  error: string | null; url: string | null; metrics: Partial<Record<MetricType, number>>; metricsAt: number | null; createdAt: number;
};

export type MetricType = "views" | "likes" | "replies" | "reposts" | "quotes" | "shares";

export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };
