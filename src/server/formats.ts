import "server-only";
import { partsFor } from "@/lib/composer";
import { languageCode, languageName, ownLanguageName } from "@/lib/languages";
import { starterFormats } from "@/lib/starter-formats";
import type { Format, MediaItem } from "@/lib/types";
import { UserError } from "./action";
import { claude } from "./agent";
import { getFormat, listFormats, saveFormat, setFormatExamples } from "./db/create";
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

const exampleSchema = {
  type: "object", additionalProperties: false, required: ["parts"],
  properties: {
    parts: {
      type: "array",
      items: { type: "object", additionalProperties: false, required: ["id", "example"], properties: { id: { type: "string" }, example: { type: "string" } } },
    },
  },
};

/** Asks Claude for example words in `language` for one format. Keeps blank parts blank. */
export async function writeFormatExample(formatId: string, rawLanguage: string): Promise<Format> {
  const language = languageCode(rawLanguage);
  if (!language) throw new UserError("That isn't a language code. Try en, vi, ja or pt-BR.");
  const format = await getFormat(formatId);
  if (!format) throw new UserError("That format no longer exists.");
  const baseParts = partsFor(format);
  const nonEmpty = baseParts.filter((p) => p.example.trim().length > 0);
  if (!nonEmpty.length) return format;
  const prompt = [
    `Write a natural example post for this format in ${languageName(language)} (${ownLanguageName(language)}), like a native speaker, not a translation.`,
    "Keep the same shape, length and tone for each part. Never add facts or links. Do not fill in parts left out of the list.",
    JSON.stringify({ name: format.name, why: format.why, parts: nonEmpty.map(({ id, label, hint, example }) => ({ id, label, hint, example })) }),
  ].join("\n\n");
  const reply = await claude.ask<{ parts: { id: string; example: string }[] }>({ prompt, schema: exampleSchema });
  const generated: Record<string, string> = {};
  for (const part of baseParts) {
    if (!part.example.trim()) { generated[part.id] = ""; continue; }
    const hit = reply.parts.find((p) => p.id === part.id);
    if (hit && hit.example.trim()) generated[part.id] = hit.example.trim().slice(0, 500);
  }
  const examples = { ...(format.examples ?? {}), [language]: generated };
  await setFormatExamples(format.id, examples);
  return { ...format, examples };
}
