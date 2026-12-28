"use server";
import { isChannelName, type ChannelName } from "@/lib/channels";
import { exampleText, partsFor, places, reinsert, type PostAnchor } from "@/lib/composer";
import { newId } from "@/server/db";
import type { Format, FormatPart, Result } from "@/lib/types";
import { act, UserError } from "@/server/action";
import { listFormats, saveFormat, setFormatLanguages, setFormatRemoved } from "@/server/db/create";
import { writeFormatExample } from "@/server/formats";
import { selectProductLanguage } from "@/server/products";
import { languageCode } from "@/lib/languages";

export async function removeFormat(id: string, removed: boolean): Promise<Result> {
  return act(async () => {
    if (typeof id !== "string" || typeof removed !== "boolean") throw new UserError("That format doesn't exist.");
    await setFormatRemoved(id, removed);
    return undefined;
  });
}

function field(value: string, label: string, limit: number, required = false) {
  if (typeof value !== "string" || value.length > limit || (required && !value.trim())) {
    throw new UserError(`${label} must be ${required ? "1" : "0"}–${limit} characters.`);
  }
  return required ? value.trim() : value;
}

function checkedParts(parts: FormatPart[], channel: ChannelName) {
  if (!Array.isArray(parts) || !parts.length || parts.length > 8) throw new UserError("Use 1 to 8 parts.");
  const named = places(channel);
  const ids = new Set<string>();
  let post = 0;
  return parts.map((p, i) => {
    const id = field(p?.id, "Part ID", 100, true);
    if (ids.has(id)) throw new UserError("Each part needs a different ID.");
    ids.add(id);
    if (!i || p.place !== parts[i - 1].place) post++;
    if (named ? !named.includes(p.place) : p.place !== "Part " + post) throw new UserError("Check the part positions.");
    return { id, place: p.place, label: field(p.label, "Label", 60, true), hint: field(p.hint, "Hint", 160), example: field(p.example, "Example", 500) };
  });
}

export async function createFormat(channel: ChannelName): Promise<Result<string>> {
  return act(async () => {
    if (!isChannelName(channel)) throw new UserError("Choose a channel.");
    const id = newId();
    const parts = [{ id: newId(), place: places(channel)?.[0] ?? "Part 1", label: "First line", hint: "", example: "" }];
    await saveFormat({ id, channel, parts, name: "New format", type: "thread", source: "custom", why: "Not studied", example: "", hasImage: false, createdAt: Date.now() });
    return id;
  });
}

export async function editFormat(id: string, name: string, parts: FormatPart[]): Promise<Result> {
  return act(async () => {
    const format = typeof id === "string" && (await listFormats()).find(f => f.id === id);
    if (!format) throw new UserError("That format was removed.");
    const checked = checkedParts(parts, format.channel);
    await saveFormat({ ...format, name: field(name, "Name", 60, true), parts: checked, edited: true,
      example: exampleText(checked) });
    return undefined;
  });
}

export async function restorePart(id: string, part: FormatPart, index: number, anchor?: PostAnchor): Promise<Result> {
  return act(async () => {
    const format = (await listFormats()).find(f => f.id === id);
    if (!format || !Number.isInteger(index)) throw new UserError("That format is gone.");
    const parts = reinsert(format.channel, partsFor(format), part, index, anchor);
    const checked = checkedParts(parts, format.channel);
    await saveFormat({ ...format, parts: checked, edited: true, example: exampleText(checked) });
    return undefined;
  });
}

export async function setFormatLanguagesAction(id: string, languages: string[] | null): Promise<Result> {
  return act(async () => {
    if (languages !== null && (!Array.isArray(languages) || languages.some((l) => !languageCode(l)))) {
      throw new UserError("Pick valid language codes.");
    }
    const clean = languages?.length ? [...new Set(languages.map((l) => languageCode(l) ?? l))] : null;
    await setFormatLanguages(id, clean);
    return undefined;
  });
}

export async function writeFormatExampleAction(id: string, language: string): Promise<Result<Format>> {
  return act(async () => writeFormatExample(id, language));
}

export async function selectLanguageAction(productId: string, code: string): Promise<Result<string>> {
  return act(async () => {
    if (typeof productId !== "string" || typeof code !== "string" || code.length > 30) throw new UserError("That language can't be used.");
    return selectProductLanguage(productId, code, { addIfMissing: true });
  });
}
