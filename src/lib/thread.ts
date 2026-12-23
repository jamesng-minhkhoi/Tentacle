import { checkPost, countText, serviceLabel, textLimit, type PostMedia } from "./threads-limits";
import type { MediaItem, PostPart } from "./types";

/** A post as its parts. The first part is the caption and media every list and count already uses. */
export type Threaded = { caption: string; media: MediaItem[]; source?: string | null; more: PostPart[] };

export const partsOf = ({ caption, media, source, more }: Threaded): PostPart[] => [{ text: caption, media, ...(source && { source }) }, ...more];
export const fromParts = ([first, ...more]: PostPart[]) => ({ caption: first?.text ?? "", media: first?.media ?? [], source: first?.source ?? null, more });

const isEmpty = (part: PostPart) => !part.text.trim() && !part.media.length;
/** Leaves out parts with nothing in them. Always keeps one. */
export function tidyParts(parts: PostPart[]): PostPart[] {
  const kept = parts.filter((p) => !isEmpty(p));
  return kept.length ? kept : parts.slice(0, 1);
}

/** Buffer posts threads to these. Its LinkedIn, Instagram and TikTok posts have no place for one. */
export const canThread = (service: string) => ["threads", "twitter", "x"].includes(service);

export const joinParts = (parts: PostPart[]): PostPart => ({ text: parts.map((p) => p.text.trim()).filter(Boolean).join("\n\n"), media: parts.flatMap((p) => p.media) });

/** What really goes to one channel: every part, or all of them as one post. */
export const outgoing = (parts: PostPart[], joined: boolean) => (joined && parts.length > 1 ? [joinParts(parts)] : parts);

export type Issue = { service: string; kind: "thread" | "over" | "other"; /** Which part, counting from 0. */ part: number; text: string; used?: number; limit?: number };

/** Everything that stops this post from going out on one channel. */
export function findIssues(service: string, parts: (PostPart & { media: PostMedia[] })[], joined: boolean): Issue[] {
  const label = serviceLabel(service);
  if (parts.length > 1 && !joined && !canThread(service)) return [{ service, kind: "thread", part: 0, text: `${label} can’t post a thread. Join it into one post or leave ${label} out.` }];
  const limit = textLimit(service);
  return outgoing(parts, joined).flatMap((p, part): Issue[] => {
    const used = countText(service, p.text);
    const name = parts.length > 1 && !joined ? `Part ${part + 1}` : "This post";
    const over: Issue[] = limit !== null && used > limit ? [{ service, kind: "over", part, used, limit, text: `${name} is ${used - limit} over ${label}’s limit of ${limit}.` }] : [];
    const others = checkPost(service, p.text, p.media).filter((x) => !x.text.includes("too many for"));
    return [...over, ...others.map((x): Issue => ({ service, kind: "other", part, text: x.text }))];
  });
}
