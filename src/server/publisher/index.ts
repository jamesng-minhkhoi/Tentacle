import "server-only";
import type { Channel, MediaItem, MetricType } from "@/lib/types";
import { buffer } from "./buffer";

export type PublishFailure =
  /** The service answered no. Nothing was created. */
  | "rejected"
  /** This post isn't there any more. */
  | "missing"
  /** The key is wrong, expired or missing a permission. Nothing was created. */
  | "unauthorized"
  /** Too many requests. Nothing was created. */
  | "rate-limited"
  /** The service was never reached. Nothing was created. */
  | "offline"
  /** No clear answer. The change may have happened: look before trying again. */
  | "unknown";

export class PublishError extends Error {
  constructor(readonly kind: PublishFailure, message: string) { super(message); }
}

export type RemotePost = {
  id: string; channelId: string; text: string; state: "scheduled" | "sending" | "published" | "failed";
  dueAt: number | null; sentAt: number | null; createdAt: number; url: string | null; error: string | null;
  metrics: Partial<Record<MetricType, number>>; metricsAt: number | null; hasMedia: boolean;
};

export type NewPost = { channel: Channel; text: string; assetIds: UploadedMedia[]; when: { mode: "queue" } | { mode: "schedule"; dueAt: number } | { mode: "now" } };
export type UploadedMedia = { id: string; kind: "image" | "video"; alt?: string };

/** Everything the app needs from a posting service. Buffer is the only one today. */
export interface Publisher {
  /** With `key`, checks that key instead of the stored one. */
  channels(key?: string): Promise<Omit<Channel, "productId">[]>;
  upload(organizationId: string, media: MediaItem): Promise<UploadedMedia>;
  create(post: NewPost): Promise<RemotePost>;
  edit(id: string, change: { text?: string; assetIds?: UploadedMedia[]; dueAt?: number }): Promise<RemotePost>;
  remove(id: string): Promise<void>;
  get(id: string): Promise<RemotePost | null>;
  /** Everything waiting or failed, plus the most recent sent posts. `complete` is false when there was more than one page of waiting posts. */
  list(organizationId: string, channelIds: string[]): Promise<{ posts: RemotePost[]; complete: boolean }>;
}

export const publisher: Publisher = buffer;
