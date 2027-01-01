import "server-only";
import { mediaFromAsset, pickAssetVersion } from "@/lib/asset-versions";
import { activeLanguage } from "@/lib/languages";
import type { PostMedia } from "@/lib/threads-limits";
import { partsFor, postGroups } from "@/lib/composer";
import { partsOf } from "@/lib/thread";
import type { Asset, Channel, MediaItem, PostPart, PostState, Product } from "@/lib/types";
import { getAsset, listFormats, listAssets, listMemory } from "@/server/db/create";
import { listDrafts, listGroup } from "@/server/db/posts";
import { channelLabel, failureText, groupPosts } from "./groups";
import { withSizes } from "@/server/draft-input";

export type EditorPart = Omit<PostPart, "media"> & { media: PostMedia[] };
/** A time the user chose, or none yet. */
export type ComposerWhen = { mode: "queue" } | { mode: "schedule"; dueAt: number | null } | { mode: "now" };
export type ComposerChannel = Pick<Channel, "id" | "service" | "avatarUrl" | "disconnected"> & { label: string; name: string };
export type ComposerData = {
  mode: "new" | "draft" | "post"; /** Draft id, or group id for a post. */ id: string | null;
  parts: EditorPart[]; channelIds: string[]; /** Channels that get every part as one post. */ joined: string[];
  language: string; formatName: string | null; hook: string | null;
  when: ComposerWhen; state: PostState | null; failure: string | null; retryIds: string[];
};
export type Params = Record<string, string | string[] | undefined>;

export const toComposerChannel = (c: Channel, _: number, all: Channel[]): ComposerChannel =>
  ({ id: c.id, service: c.service, avatarUrl: c.avatarUrl, disconnected: c.disconnected, label: channelLabel(c, all), name: c.displayName || c.name });

function defaultChannels(channels: Channel[]) {
  const usable = channels.filter((c) => !c.disconnected);
  const threads = usable.filter((c) => c.service === "threads");
  return (threads.length ? threads : usable.slice(0, 1)).map((c) => c.id);
}

const withFiles = (parts: PostPart[]): Promise<EditorPart[]> => Promise.all(parts.map(async (p) => ({ ...p, media: await withSizes(p.media) })));

const blank = (channelIds: string[], language: string): ComposerData =>
  ({ mode: "new", id: null, parts: [{ text: "", media: [] }], channelIds, joined: [], language, formatName: null, hook: null, when: { mode: "queue" }, state: null, failure: null, retryIds: [] });

async function fromPost(groupId: string, product: Product, channels: Channel[]): Promise<ComposerData | null> {
  const posts = (await listGroup(groupId)).filter((p) => p.productId === product.id && ["scheduled", "sending", "failed"].includes(p.state));
  const [group] = groupPosts(posts, channels);
  if (!group) return null;
  return {
    mode: "post", id: group.id, parts: await withFiles(partsOf(group.first)), channelIds: posts.map((p) => p.channelId), joined: posts.flatMap((p) => (p.joined ? [p.channelId] : [])),
    language: group.first.language ?? activeLanguage(product), formatName: group.first.formatName ?? null, hook: group.first.hook ?? null,
    when: { mode: "schedule", dueAt: group.at }, state: group.state, failure: group.state === "failed" ? failureText(group, channels) : null,
    retryIds: posts.filter((p) => p.state === "failed").map((p) => p.id),
  };
}

async function fromDraft(id: string, product: Product, channels: Channel[]): Promise<ComposerData | null> {
  const draft = (await listDrafts(product.id)).find((d) => d.id === id);
  if (!draft) return null;
  const kept = draft.channelIds.filter((c) => channels.some((x) => x.id === c));
  return {
    ...blank(kept.length ? kept : defaultChannels(channels), draft.language ?? activeLanguage(product)), mode: "draft", id,
    parts: await withFiles(partsOf(draft)), joined: draft.joined.filter((c) => kept.includes(c)),
    formatName: draft.formatName ?? null, hook: draft.hook ?? null,
  };
}

async function fromAsset(id: string, product: Product, channels: Channel[], assets: Asset[]): Promise<ComposerData | null> {
  const asset = await getAsset(id);
  if (!asset || asset.productId !== product.id) return null;
  const lang = activeLanguage(product);
  const picked = pickAssetVersion(assets, asset.id, lang)?.asset ?? asset;
  const media: MediaItem[] = picked.file && picked.mime ? [mediaFromAsset(picked)] : [];
  return { ...blank(defaultChannels(channels), lang), parts: await withFiles([{ text: media.length ? "" : asset.text ?? "", media }]) };
}

/** Reads ?compose=new, ?draft=, ?asset= or ?post= from the queue's address. Null when nothing should open. */
export async function loadComposer(params: Params, product: Product, channels: Channel[], assets: Asset[] = []): Promise<ComposerData | null> {
  const get = (name: string) => (typeof params[name] === "string" ? params[name] : null);
  const [post, draft, asset, at] = [get("post"), get("draft"), get("asset"), Number(get("at"))];
  if (post) return fromPost(post, product, channels);
  if (draft) return fromDraft(draft, product, channels);
  if (asset) return fromAsset(asset, product, channels, assets.length ? assets : await listAssets(product.id));
  const line = get("line");
  if (line) {
    const item = (await listMemory(product.id)).find(m => m.id === line && (m.part === "context" || m.part === "never"));
    return item ? { ...blank(defaultChannels(channels), activeLanguage(product)), parts: [{ text: item.text, media: [] }] } : null;
  }
  if (get("compose") !== "new") return null;
  const data = blank(defaultChannels(channels), activeLanguage(product));
  const formatId = get("format");
  if (formatId) {
    const format = (await listFormats()).find(f => f.id === formatId);
    if (!format) return null;
    data.formatName = format.name;
    const groups = postGroups(partsFor(format));
    if (groups.length) data.parts = groups.map(() => ({ text: "", media: [] }));
  }
  return { ...data, when: at > Date.now() ? { mode: "schedule", dueAt: at } : { mode: "queue" } };
}
