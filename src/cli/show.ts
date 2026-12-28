import { join } from "node:path";
import { languageLabel } from "@/lib/languages";
import { outgoing, partsOf, tidyParts } from "@/lib/thread";
import type { Draft, MetricType, Post, PostPart } from "@/lib/types";
import { isUserError } from "@/server/action";
import type { ItemResult, ItemState } from "@/server/batches";
import type { Batch } from "@/server/db/batches";
import { assertReady } from "@/server/drafts";
import { mediaDir } from "@/server/paths";

export const shortId = (id: string) => (/^[0-9a-f]{8}-/.test(id) ? id.slice(0, 8) : id);
export const clock = (at: number) =>
  new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(at);
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const lines = (...parts: (string | false | null | undefined)[]) => parts.filter((p) => typeof p === "string").join("\n");
const indent = (text: string) => text.split("\n").map((l) => (l ? `    ${l}` : "")).join("\n");

const files = (part: PostPart) => (part.media.length ? part.media.map((m) => `    Picture or video: ${join(mediaDir(), m.file)}${m.alt ? ` (${m.alt})` : ""}`).join("\n") : null);
export const partsText = (parts: PostPart[]) =>
  parts.map((p, i) => lines(parts.length > 1 && `  Part ${i + 1} of ${parts.length}`, indent(p.text), files(p))).join("\n\n");

/** What stops a draft from going out, or null. */
export async function blocker(draft: Draft): Promise<string | null> {
  try { await assertReady(draft); return null; } catch (error) {
    if (isUserError(error)) return error.message;
    throw error;
  }
}

export const langText = (code: string | null | undefined) => (code ? `${languageLabel(code)} [${code}]` : "Not labelled");

export async function draftView(draft: Draft, labels: Map<string, string>) {
  const parts = tidyParts(partsOf(draft));
  const channels = draft.channelIds.flatMap((id) => labels.get(id) ?? []);
  return {
    id: draft.id, title: draft.title, channels, joined: draft.joined.flatMap((id) => labels.get(id) ?? []),
    parts, format: draft.formatName, language: draft.language ?? null, hook: draft.hook ?? null,
    updatedAt: new Date(draft.updatedAt).toISOString(), notReady: await blocker(draft),
  };
}
export const draftText = (d: Awaited<ReturnType<typeof draftView>>) =>
  lines(
    `${shortId(d.id)}  ${d.channels.join(", ") || "No channel"}${d.joined.length ? " (joined into one post)" : ""}  ${langText(d.language)}`,
    d.format && `  Format: ${d.format}`, d.hook && `  Hook: ${d.hook}`,
    partsText(d.parts), d.notReady && `  Not ready: ${d.notReady}`,
  );

const singular: Record<MetricType, string> = { views: "view", likes: "like", replies: "reply", reposts: "repost", quotes: "quote", shares: "share" };
const metricNames = Object.keys(singular) as MetricType[];
export function postView(post: Post, labels: Map<string, string>) {
  return {
    id: post.id, channel: labels.get(post.channelId) ?? "A channel that is gone", state: post.state, at: iso(post.sentAt ?? post.dueAt),
    format: post.formatName, language: post.language ?? null, hook: post.hook ?? null,
    parts: outgoing(partsOf(post), post.joined), error: post.error, url: post.url, numbers: post.metricsAt ? post.metrics : null,
  };
}
const iso = (at: number | null) => (at === null ? null : new Date(at).toISOString());
export const numbersText = (numbers: Post["metrics"] | null) =>
  metricNames.flatMap((m) => (numbers?.[m] === undefined ? [] : `${numbers[m].toLocaleString("en-US")} ${numbers[m] === 1 ? singular[m] : m}`)).join(", ") || "No numbers yet";

export const stateNames: Record<ItemState, string> = {
  "in-buffer": "In Buffer", "not-sent": "Not sent", "partly-sent": "Sent to some channels only",
  "not-known": "Not known. Check with: tentacle queue <product> --refresh", "taken-back": "Taken back",
};

/** Every word that would go out, where and when. This is what the owner says yes to. */
export function batchText(batch: Batch, results: ItemResult[]): string {
  const posts = batch.items.map((item, i) => {
    const result = results.find((r) => r.draftId === item.draftId);
    const joined = item.channels.filter((c) => item.joined.includes(c.id)).map((c) => c.label);
    return lines(`${i + 1}. ${clock(item.dueAt)}  ${item.channels.map((c) => c.label).join(", ")}  ${langText(item.language)}`,
      item.formatName && `  Format: ${item.formatName}`, item.hook && `  Hook: ${item.hook}`,
      joined.length > 0 && item.parts.length > 1 && `  Joined into one post on ${joined.join(", ")}`,
      partsText(item.parts),
      ...(item.warnings ?? []).map((w) => `  Warning: ${w}`),
      result && `  ${stateNames[result.state]}`, ...(result?.problems ?? []).map((p) => `  ${p}`));
  });
  const replaced = batch.replacedBy ? [`Replaced by ${batch.replacedBy}. This one can't be sent.`] : [];
  return [`List ${batch.id}: ${count(batch.items.length, "post")}`, ...replaced, ...posts].join("\n\n");
}
