export type Tip = { text: string; firm: boolean };
const shorter = "Shorter first parts show up more in posts that took off.";

/** At most one tip, about the first part only. It never stops a post. */
export function firstPartTip(text: string): Tip | null {
  const length = Array.from(text).length;
  if (length > 350) return { text: `This first part is very long. ${shorter}`, firm: true };
  return length > 150 ? { text: shorter, firm: false } : null;
}

const least = 12;
const fits = (text: string, at: number) => text.slice(0, at).trim().length >= least && text.slice(at).trim().length >= least;

/** Where a long part splits best: after its opening lines, else after a sentence. Null when there is no good place. */
export function splitPoint(text: string): number | null {
  const ends = (pattern: RegExp) => [...text.matchAll(pattern)].map((m) => m.index + m[0].length).filter((at) => fits(text, at));
  const [line] = [...ends(/\n\s*\n/g), ...ends(/\n/g)];
  if (line !== undefined) return line;
  const sentences = ends(/[.!?]\s+/g);
  return sentences.findLast((at) => at <= 150) ?? sentences[0] ?? null;
}

export const splitText = (text: string, at: number): [string, string] => [text.slice(0, at).trimEnd(), text.slice(at).trimStart()];
