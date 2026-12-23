/** Blanks are the parts only the owner can fill in: "[what you stopped checking]". One word in brackets, like "[sic]", is not one. */
const pattern = () => /\[([^[\]\n]*[^[\]\s][^\S\n]+[^[\]\s][^[\]\n]*)\]/g;
export const maxAnswer = 200;

/** Every blank once, in reading order. */
export const blanksIn = (...texts: string[]) => [...new Set(texts.flatMap((t) => [...t.matchAll(pattern())].map((m) => m[1].trim())))];

export type Piece = { text: string; blank?: string };
/** The text cut at its blanks, so each one can be drawn and tapped. */
export function pieces(text: string): Piece[] {
  const out: Piece[] = [];
  let at = 0;
  for (const m of text.matchAll(pattern())) {
    if (m.index > at) out.push({ text: text.slice(at, m.index) });
    out.push({ text: m[0], blank: m[1].trim() });
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at) });
  return out;
}

/** The blank at a caret position, if any. */
export function blankAt(text: string, position: number): string | null {
  for (const m of text.matchAll(pattern())) if (position > m.index && position < m.index + m[0].length) return m[1].trim();
  return null;
}

/** Brackets in an answer would make a new blank, so they go. */
export const cleanAnswer = (answer: string) => answer.replace(/[[\]]/g, "").replace(/\s+/g, " ").trim().slice(0, maxAnswer);

export function fillBlanks(text: string, answers: Record<string, string>): string {
  return text.replace(pattern(), (whole, words: string, at: number) => {
    const key = words.trim();
    if (!Object.hasOwn(answers, key)) return whole;
    const endsHere = /^[.,!?;:]/.test(text.slice(at + whole.length));
    return endsHere ? answers[key].replace(/[.,;:]+$/, "") : answers[key];
  });
}

/** One short question for a blank, even when nobody wrote one. */
export const questionFor = (blank: string, asks: Record<string, string> = {}) => (Object.hasOwn(asks, blank) ? asks[blank] : `What goes here: ${blank}?`);
