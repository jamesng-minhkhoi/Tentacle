import "server-only";
import type { ChannelName } from "@/lib/channels";
import { checkFormat, formatPrompt, formatSchema, type FormatIdea } from "@/lib/format-rules";
import { starterFormats } from "@/lib/starter-formats";
import type { Format, MediaItem } from "@/lib/types";
import { UserError } from "./action";
import { claude } from "./agent";
import { newId } from "./db";
import { getFormat, listFormats, saveFormat } from "./db/create";
import { getSetting, setSetting } from "./db/products";

export type FormatWithImage = Format & { image: MediaItem | null };
const imageKey = (id: string) => `format-image:${id}`;

/** Adds each starter once and keeps its text current. A removed starter stays removed, because saving never touches that. */
export async function ensureStarterFormats() {
  for (const format of starterFormats) {
    const saved = await getFormat(format.id);
    if (!saved || (["name", "type", "channel", "example", "why", "hasImage", "createdAt"] as const).some((k) => saved[k] !== format[k])) await saveFormat(format);
  }
}

export async function formatImage(id: string): Promise<MediaItem | null> {
  const saved = await getSetting(imageKey(id));
  return saved ? JSON.parse(saved) as MediaItem : null;
}

export async function loadFormats(): Promise<FormatWithImage[]> {
  await ensureStarterFormats();
  return Promise.all((await listFormats()).map(async (f) => ({ ...f, image: f.hasImage ? await formatImage(f.id) : null })));
}

export async function classifyPost(text: string, hasImage: boolean, channel: ChannelName = "threads"): Promise<FormatIdea> {
  const checked = checkFormat(await claude.ask<unknown>({ prompt: formatPrompt(text, hasImage, channel), schema: formatSchema }));
  if (!checked.ok) throw new UserError("Claude couldn't name this format.");
  return checked.value;
}

export async function saveLovedFormat(idea: FormatIdea, post: { text: string; link: string | null; image: MediaItem | null; channel: ChannelName }): Promise<Format> {
  const format: Format = { id: newId(), ...idea, channel: post.channel, example: post.text, hasImage: Boolean(post.image), source: post.link ?? "pasted", createdAt: Date.now() };
  if (post.image) await setSetting(imageKey(format.id), JSON.stringify(post.image));
  await saveFormat(format);
  return format;
}
