import "server-only";
import { starterFormats } from "@/lib/starter-formats";
import type { Format, MediaItem } from "@/lib/types";
import { getFormat, listFormats, saveFormat } from "./db/create";
import { getSetting } from "./db/products";

export type FormatWithImage = Format & { image: MediaItem | null };
const imageKey = (id: string) => `format-image:${id}`;

/** Adds each starter once and keeps its text current. A removed starter stays removed, because saving never touches that. */
export async function ensureStarterFormats() {
  for (const format of starterFormats) {
    const saved = await getFormat(format.id);
    if (saved?.edited) continue;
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
