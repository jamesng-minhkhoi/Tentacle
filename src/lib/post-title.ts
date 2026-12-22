/** The first line, short enough for a list. */
export function titleFrom(text: string): string {
  const first = text.split("\n").find((l) => l.trim())?.trim() ?? "";
  return first.length > 60 ? `${first.slice(0, 59).trimEnd()}…` : first;
}

/** A title made from the words follows the words. A title that came from elsewhere stays. */
export function retitle(before: { title: string; caption: string } | null, caption: string): string {
  return before && before.title !== titleFrom(before.caption) ? before.title : titleFrom(caption);
}
