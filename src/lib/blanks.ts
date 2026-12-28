/** Blanks are the parts only the owner can fill in: "[what you stopped checking]" or "[今週やめたこと]". One ASCII word like "[sic]" is not one. */
const nonSpaced = /[\u3040-\u30ff\u3400-\u9fff\u0e00-\u0eff\u1780-\u17ff]/;
const pattern = () => /\[([^[\]\n]+)\]/g;
const isBlank = (inner: string) => {
  const trimmed = inner.trim();
  if (!trimmed) return false;
  return /\S[^\S\n]+\S/.test(trimmed) || (nonSpaced.test(trimmed) && Array.from(trimmed).length >= 2);
};
export const maxAnswer = 200;

/** Every blank once, in reading order. */
export const blanksIn = (...texts: string[]) => [...new Set(texts.flatMap((t) => [...t.matchAll(pattern())].filter((m) => isBlank(m[1])).map((m) => m[1].trim())))];

export type Piece = { text: string; blank?: string };
/** The text cut at its blanks, so each one can be drawn and tapped. */
export function pieces(text: string): Piece[] {
  const out: Piece[] = [];
  let at = 0;
  for (const m of text.matchAll(pattern())) {
    if (!isBlank(m[1])) continue;
    if (m.index > at) out.push({ text: text.slice(at, m.index) });
    out.push({ text: m[0], blank: m[1].trim() });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

/** The blank at a caret position, if any. */
export function blankAt(text: string, position: number): string | null {
  for (const m of text.matchAll(pattern())) if (isBlank(m[1]) && position > m.index && position < m.index + m[0].length) return m[1].trim();
  return null;
}

/** Brackets in an answer would make a new blank, so they go. */
export const cleanAnswer = (answer: string) => answer.replace(/[[\]]/g, "").replace(/\s+/g, " ").trim().slice(0, maxAnswer);

export function fillBlanks(text: string, answers: Record<string, string>): string {
  return text.replace(pattern(), (whole, words: string, at: number) => {
    if (!isBlank(words)) return whole;
    const key = words.trim();
    if (!Object.hasOwn(answers, key)) return whole;
    const endsHere = /^[.,!?;:]/.test(text.slice(at + whole.length));
    return endsHere ? answers[key].replace(/[.,;:]+$/, "") : answers[key];
  });
}

/** One short question for a blank, even when nobody wrote one. */
export const questionFor = (blank: string, asks: Record<string, string> = {}) => (Object.hasOwn(asks, blank) ? asks[blank] : `What goes here: ${blank}?`);
