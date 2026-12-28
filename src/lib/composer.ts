import type { ChannelName } from "./channels";
import type { Format, FormatPart, MemoryItem } from "./types";

export const appliesTo = (item: MemoryItem, formatId?: string) =>
  !item.scope || (formatId !== undefined && item.scope.includes(formatId));

export function places(channel: ChannelName) {
  if (channel === "youtube") return ["Video", "Title", "Description"];
  if (channel === "reddit") return ["Title", "Post"];
  return null;
}

export function ordered(channel: ChannelName, parts: FormatPart[]) {
  if (places(channel)) return parts;
  let post = 0;
  return parts.map((p, i) => {
    if (!i || p.place !== parts[i - 1].place) post++;
    return { ...p, place: "Part " + post };
  });
}

/** Toggle the boundary above this row, leaving later boundaries intact. */
export function togglePost(parts: FormatPart[], index: number) {
  const current = parts[index].place;
  const previous = parts[index - 1].place;
  const place = current === previous ? "new" : previous;
  return ordered("threads", parts.map((p, i) => i >= index && p.place === current ? { ...p, place } : p));
}

export type PostAnchor = { id: string; after: boolean };

export function postAnchor(parts: FormatPart[], index: number): PostAnchor | undefined {
  const place = parts[index].place;
  if (!place.startsWith("Part ")) return;
  if (parts[index - 1]?.place === place) return { id: parts[index - 1].id, after: true };
  if (parts[index + 1]?.place === place) return { id: parts[index + 1].id, after: false };
}

export function reinsert(channel: ChannelName, parts: FormatPart[], part: FormatPart, index: number, anchor?: PostAnchor) {
  const next = [...parts];
  const sibling = anchor ? parts.findIndex(p => p.id === anchor.id) : -1;
  // A removed post's old number may now belong to another post.
  const place = places(channel) ? part.place : parts[sibling]?.place ?? "new";
  const at = sibling < 0 ? index : sibling + (anchor?.after ? 1 : 0);
  next.splice(at, 0, { ...part, place });
  return ordered(channel, next);
}

export function postGroups(parts: FormatPart[]) {
  const groups: FormatPart[][] = [];
  for (const part of parts) {
    const last = groups.at(-1);
    if (last && last[0].place === part.place && part.place.startsWith("Part ")) last.push(part);
    else groups.push([part]);
  }
  return groups;
}

export function postExamples(parts: FormatPart[], placeholders = false) {
  return postGroups(parts).map(group => ({
    ...group[0],
    example: group.map(p => p.example || (placeholders ? p.label : "")).filter(Boolean).join("\n"),
    label: group.map(p => p.label).join("\n"),
  }));
}

export function exampleText(parts: FormatPart[]) {
  return postExamples(parts).map(p => p.example.replace(/\n{2,}/g, "\n")).join("\n\n");
}

const withLanguageExample = (parts: FormatPart[], format: Format, language?: string | null) => {
  const examples = language ? format.examples?.[language] : undefined;
  if (!examples) return parts;
  return parts.map((p) => (Object.hasOwn(examples, p.id) && p.example ? { ...p, example: examples[p.id] } : p));
};

export function partsFor(format: Format, language?: string | null): FormatPart[] {
  if (format.parts) return withLanguageExample(format.parts, format, language);
  const { example, channel, type } = format;
  const part = (place: string, label: string, hint: string, words = "") =>
    ({ id: place, place, label, hint, example: words.slice(0, 500) });
  if (channel === "youtube") return withLanguageExample([
    part("Video", "Your screen recording", "Vertical or square, 3 minutes at most. First seconds show the action."),
    part("Title", "What it does", "100 characters at most", example),
    part("Description", "One or two lines", "Then the store link"),
  ], format, language);
  if (channel === "reddit") return withLanguageExample([
    part("Title", "Title", "Say what the post is about", example),
    part("Post", "Post", "Give the details"),
  ], format, language);
  if (format.id === "starter-thread") {
    const [opening, ...closing] = example.split("\n\n");
    const [first, ...list] = opening.split("\n");
    return withLanguageExample([
      part("Part 1", "First line", "Say who it is for", first),
      { ...part("Part 1", "Short list", "2 to 4 items, one line each", list.join("\n")), id: "list" },
      part("Part 2", "Last part", "What the list leaves out, then the store link", closing.join("\n\n")),
    ], format, language);
  }
  if (type === "thread") {
    const [first, list, ...last] = example.split("\n\n");
    return withLanguageExample([
      part("Part 1", "First line", "Say who it is for", first),
      part("Part 2", "Short list", "2 to 4 items, one line each", list),
      part("Part 3", "Last part", "What the list leaves out", last.join("\n\n")),
    ], format, language);
  }
  return withLanguageExample([part("Part 1", "First line", format.why.slice(0, 160), example)], format, language);
}

export function copyParts(format: Format, channel: ChannelName) {
  if (!places(channel)) return partsFor(format);
  const [first, ...rest] = partsFor(format);
  const body = channel === "reddit" ? "Post" : "Description";
  const copied = [{ ...first, place: "Title" }, ...rest.map(p => ({ ...p, place: body }))];
  const defaults = partsFor({ ...format, parts: null, channel });
  if (!rest.length) copied.push({ ...defaults.at(-1)!, id: crypto.randomUUID() });
  if (channel === "youtube" && copied.length < 8) copied.unshift({ ...defaults[0], id: crypto.randomUUID() });
  return copied;
}
