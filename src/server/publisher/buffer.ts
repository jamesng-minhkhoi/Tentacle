import "server-only";
import type { Channel, MediaItem, MetricType, PostingSlot } from "@/lib/types";
import { readMedia } from "../media";
import { call, graphql, uploadUrl } from "./http";
import { PublishError, type NewPart, type NewPost, type Publisher, type RemotePost, type UploadedMedia } from ".";

const postFields = `id channelId text status dueAt sentAt createdAt externalLink error { message }
  assets { mimeType } metrics { type value } metricsUpdatedAt
  metadata { ... on ThreadsPostMetadata { thread { text } } ... on TwitterPostMetadata { thread { text } } }`;

type ApiPost = {
  id: string; channelId: string; text: string; status: string; dueAt: string | null; sentAt: string | null; createdAt: string; externalLink: string | null;
  error: { message: string } | null; assets: { mimeType: string }[]; metrics: { type: string; value: number }[] | null; metricsUpdatedAt: string | null;
  metadata: { thread?: { text: string | null }[] | null } | null;
};

const states: Record<string, RemotePost["state"]> = { scheduled: "scheduled", sending: "sending", sent: "published", error: "failed" };
const metricNames: Record<string, MetricType> = { views: "views", reach: "views", impressions: "views", reactions: "likes", comments: "replies", reposts: "reposts", quotes: "quotes", shares: "shares" };
const time = (value: string | null) => (value ? Date.parse(value) : null);

function toMetrics(list: ApiPost["metrics"]) {
  const metrics: RemotePost["metrics"] = {};
  for (const { type, value } of list ?? []) {
    const name = metricNames[type];
    if (name) metrics[name] = Math.max(metrics[name] ?? 0, value);
  }
  return metrics;
}

const toPost = (p: ApiPost): RemotePost => ({
  id: p.id, channelId: p.channelId, text: p.text, state: states[p.status] ?? "scheduled", dueAt: time(p.dueAt), sentAt: time(p.sentAt),
  createdAt: Date.parse(p.createdAt), url: p.externalLink, error: p.error?.message ?? null, metrics: toMetrics(p.metrics),
  metricsAt: time(p.metricsUpdatedAt), hasMedia: p.assets.length > 0,
  thread: p.metadata?.thread?.length ? p.metadata.thread.map((t) => t.text ?? "") : null,
});

type MutationReply = { post?: ApiPost; id?: string; message?: string };

function accepted(reply: MutationReply): RemotePost {
  if (reply.post) return toPost(reply.post);
  if (reply.message) throw new PublishError("rejected", reply.message);
  throw new PublishError("unknown", "Buffer sent an answer Tentacle can't read.");
}

const assetInput = ({ id, kind, alt }: UploadedMedia) => ({ [kind]: { id, ...(alt && kind === "image" ? { metadata: { altText: alt } } : {}) } });
/** Buffer keeps a thread per network. Every part goes in, the first one too, and the post's own text repeats that first part. */
function threadInput(service: string, parts: NewPart[]) {
  const network = service === "threads" ? "threads" : service === "twitter" || service === "x" ? "twitter" : null;
  if (!network) throw new PublishError("rejected", "This channel can't post a thread.");
  return { metadata: { [network]: { thread: parts.map((p) => ({ text: p.text, assets: p.assetIds.map(assetInput) })) } } };
}
const firstPart = ([first]: NewPart[]) => ({ text: first?.text ?? "", assets: (first?.assetIds ?? []).map(assetInput) });
const iso = (at: number) => new Date(at).toISOString();

function modeInput(when: NewPost["when"]) {
  if (when.mode === "schedule") return { mode: "customScheduled", dueAt: iso(when.dueAt) };
  return { mode: when.mode === "now" ? "shareNow" : "addToQueue" };
}

type ApiChannel = {
  id: string; name: string; displayName: string | null; service: string; avatar: string; timezone: string;
  isDisconnected: boolean; isLocked: boolean; isQueuePaused: boolean; postingSchedule: PostingSlot[];
};

async function channels(key?: string): Promise<Omit<Channel, "productId">[]> {
  const { account } = await graphql<{ account: { organizations: { id: string }[] } }>("query { account { organizations { id } } }", {}, key);
  const lists = await Promise.all(account.organizations.map(async ({ id }) => {
    const data = await graphql<{ channels: ApiChannel[] }>(
      `query ($input: ChannelsInput!) { channels(input: $input) { id name displayName service avatar timezone isDisconnected isLocked isQueuePaused
        postingSchedule { day times paused } } }`, { input: { organizationId: id } }, key);
    return data.channels.map((c) => ({
      id: c.id, organizationId: id, service: c.service, name: c.name, displayName: c.displayName ?? c.name, avatarUrl: c.avatar || null,
      timezone: c.timezone, schedule: c.postingSchedule, disconnected: c.isDisconnected || c.isLocked, queuePaused: c.isQueuePaused,
    }));
  }));
  return lists.flat();
}

async function upload(organizationId: string, media: MediaItem): Promise<UploadedMedia> {
  const stored = await readMedia(media.file);
  if (!stored) throw new PublishError("rejected", "A picture on this post is missing from this Mac. Remove it and add it again.");
  const b64 = (value: string) => Buffer.from(value).toString("base64");
  const response = await call(uploadUrl(), {
    headers: {
      "Tus-Resumable": "1.0.0", "Content-Type": "application/offset+octet-stream", "Upload-Length": String(stored.bytes.length),
      "Upload-Metadata": `filename ${b64(media.file)},organizationId ${b64(organizationId)}`,
    },
    body: new Uint8Array(stored.bytes), timeout: 120_000,
  });
  if (response.status >= 400 && response.status < 500) throw new PublishError("rejected", "Buffer couldn't read one of the files on this post.");
  const asset = await response.json().catch(() => null) as { id?: string } | null;
  if (!response.ok || !asset?.id) throw new PublishError("offline", "A file didn't upload to Buffer. Try again.");
  return { id: asset.id, kind: media.mime.startsWith("video/") ? "video" : "image", alt: media.alt };
}

async function create({ channel, parts, when }: NewPost): Promise<RemotePost> {
  const metadata = channel.service === "instagram" ? { metadata: { instagram: { type: "post", shouldShareToFeed: true } } } : parts.length > 1 ? threadInput(channel.service, parts) : {};
  const input = { channelId: channel.id, ...firstPart(parts), schedulingType: "automatic", ...modeInput(when), ...metadata };
  const data = await graphql<{ createPost: MutationReply }>(
    `mutation ($input: CreatePostInput!) { createPost(input: $input) { ... on PostActionSuccess { post { ${postFields} } } ... on MutationError { message } } }`, { input });
  return accepted(data.createPost);
}

async function edit(id: string, { service, parts, thread, dueAt }: { service: string; parts?: NewPart[]; thread?: boolean; dueAt?: number }): Promise<RemotePost> {
  const input = { id, ...(parts && firstPart(parts)), ...(parts && thread && threadInput(service, parts)), ...(dueAt ? modeInput({ mode: "schedule", dueAt }) : {}) };
  const data = await graphql<{ editPost: MutationReply }>(
    `mutation ($input: EditPostInput!) { editPost(input: $input) { ... on PostActionSuccess { post { ${postFields} } } ... on MutationError { message } } }`, { input });
  return accepted(data.editPost);
}

async function remove(id: string) {
  const { deletePost } = await graphql<{ deletePost: MutationReply }>(
    "mutation ($input: DeletePostInput!) { deletePost(input: $input) { ... on DeletePostSuccess { id } ... on MutationError { message } } }", { input: { id } });
  if (!deletePost.id) throw new PublishError(deletePost.message ? "rejected" : "unknown", deletePost.message ?? "Buffer sent an answer Tentacle can't read.");
}

async function get(id: string): Promise<RemotePost | null> {
  try {
    const { post } = await graphql<{ post: ApiPost | null }>(`query ($input: PostInput!) { post(input: $input) { ${postFields} } }`, { input: { id } });
    return post && toPost(post);
  } catch (error) {
    if (error instanceof PublishError && error.kind === "missing") return null;
    throw error;
  }
}

type Page = { edges: { node: ApiPost }[] | null; pageInfo: { hasNextPage: boolean } };

async function list(organizationId: string, channelIds: string[]) {
  const input = (status: string[]) => ({ organizationId, filter: { channelIds, status }, sort: [{ field: "dueAt", direction: "desc" }] });
  // Both lists in one request: the Free plan allows about 33 requests a day per channel.
  const data = await graphql<{ waiting: Page; sent: Page }>(
    `query ($waiting: PostsInput!, $sent: PostsInput!) {
      waiting: posts(first: 100, input: $waiting) { edges { node { ${postFields} } } pageInfo { hasNextPage } }
      sent: posts(first: 100, input: $sent) { edges { node { ${postFields} } } pageInfo { hasNextPage } } }`,
    { waiting: input(["scheduled", "sending", "error"]), sent: input(["sent"]) });
  const nodes = [...(data.waiting.edges ?? []), ...(data.sent.edges ?? [])];
  return { posts: nodes.map((e) => toPost(e.node)), complete: !data.waiting.pageInfo.hasNextPage };
}

export const buffer: Publisher = { channels, upload, create, edit, remove, get, list };
