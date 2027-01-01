import type { MediaItem } from "./types";

export type PostMedia = MediaItem & { /** File size, when known. */ bytes?: number };
export type PostProblem = { field: "caption" | "media"; text: string };

type Limits = { label: string; text: number; links?: number; imageTypes?: string[]; imageBytes?: number; needsMedia?: boolean };

const megabyte = 1024 * 1024;
export const limits: Record<string, Limits> = {
  threads: { label: "Threads", text: 500, links: 5, imageTypes: ["image/jpeg", "image/png"], imageBytes: 8 * megabyte },
  instagram: { label: "Instagram", text: 2200, needsMedia: true },
  tiktok: { label: "TikTok", text: 2200, needsMedia: true },
  twitter: { label: "X", text: 280 },
  x: { label: "X", text: 280 },
  linkedin: { label: "LinkedIn", text: 3000 },
};

export const serviceLabel = (service: string) => limits[service]?.label ?? service.charAt(0).toUpperCase() + service.slice(1);
export const textLimit = (service: string) => limits[service]?.text ?? null;

/** Threads counts UTF-8 bytes, so "é" is 2 and an emoji is 4 or more. Others count characters. */
export const countText = (service: string, text: string) => (service === "threads" ? new TextEncoder().encode(text).length : Array.from(text).length);

/** Repeats count: the same link twice is two links. */
export const countLinks = (text: string) => text.match(/\bhttps?:\/\/[^\s]+|\bwww\.[^\s]+/gi)?.length ?? 0;

function mediaProblem({ label, imageTypes, imageBytes, needsMedia }: Limits, media: PostMedia[]) {
  if (needsMedia && !media.length) return `${label} needs a picture or a video.`;
  if (imageTypes && media.some((m) => m.mime.startsWith("image/") && !imageTypes.includes(m.mime))) return `${label} takes JPG and PNG pictures. Remove the other ones.`;
  if (imageBytes && media.some((m) => m.mime.startsWith("image/") && (m.bytes ?? 0) > imageBytes)) return `${label} takes pictures up to ${imageBytes / megabyte} MB. Use a smaller one.`;
  return null;
}

/** What stops this post from going out on one channel, in words for the user. */
export function checkPost(service: string, text: string, media: PostMedia[]): PostProblem[] {
  const rules = limits[service];
  if (!rules) return [];
  const found: PostProblem[] = [];
  const over = countText(service, text) - rules.text;
  if (over > 0) found.push({ field: "caption", text: `${over} too many for ${rules.label}. The limit is ${rules.text}.` });
  const links = countLinks(text);
  if (rules.links && links > rules.links) found.push({ field: "caption", text: `${rules.label} allows ${rules.links} links. This has ${links}.` });
  const picture = mediaProblem(rules, media);
  if (picture) found.push({ field: "media", text: picture });
  return found;
}
