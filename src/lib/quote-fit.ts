/** Lays out the words of a quote card before it is drawn, so long text shrinks instead of spilling out. */
export const card = { width: 1080, height: 1350, padding: 96, footer: 120 };
export const lineHeight = 1.18;
const sizes = [104, 92, 80, 70, 62, 54, 48, 42, 36, 32];

/** Inter Tight Medium advance widths, less the card's tight tracking, as a share of the font size. */
const groups: [RegExp, number][] = [
  [/[iljI.,:;'’!|]/, 0.27], [/ /, 0.23], [/[ftr()[\]/"\-“”]/, 0.46], [/[mMwW@—%…]/, 0.99], [/[A-HJ-LN-VX-Z&]/, 0.73], [/[a-z0-9]/, 0.58], [/[\u0020-\u024f\u1e00-\u1eff]/, 0.72],
];
const charWidth = (ch: string) => (groups.find(([re]) => re.test(ch))?.[1] ?? 1) - 0.01;
export const textWidth = (text: string, size: number) => [...text].reduce((sum, ch) => sum + charWidth(ch), 0) * size;

/** Letters the card font can draw. Anything else would make the renderer fetch a font or an emoji from the internet. */
export const cardSafe = (text: string) =>
  text.replace(/[^\u0020-\u007e\u00a0-\u0148\u014a-\u017f\u01a0\u01a1\u01af\u01b0\u1ea0-\u1ef9\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026\u20ab\u20ac\u2192\n]/g, "")
    .replace(/\u00a0/g, " ").replace(/[ \t]{2,}/g, " ").replace(/ +\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();

function splitWord(word: string, size: number, max: number): string[] {
  const parts = [""];
  for (const ch of word) {
    if (textWidth(parts[parts.length - 1] + ch, size) > max) parts.push("");
    parts[parts.length - 1] += ch;
  }
  return parts;
}

export function wrap(text: string, size: number, max: number): string[] {
  return text.split("\n").flatMap((paragraph) => {
    const lines = [""];
    for (const word of paragraph.split(" ").flatMap((w) => splitWord(w, size, max))) {
      const last = lines[lines.length - 1];
      const joined = last ? `${last} ${word}` : word;
      if (textWidth(joined, size) <= max) lines[lines.length - 1] = joined;
      else lines.push(word);
    }
    return lines;
  });
}

/** Keeps the line breaks when they fit at any size. Otherwise runs the lines together, which always fits 500 bytes. */
export function fitQuote(text: string): { size: number; lines: string[] } {
  const maxWidth = card.width - card.padding * 2;
  const maxHeight = card.height - card.padding * 2 - card.footer;
  for (const candidate of [text, text.replace(/\s+/g, " ")]) {
    for (const size of sizes) {
      const lines = wrap(candidate, size, maxWidth);
      if (lines.length * size * lineHeight <= maxHeight) return { size, lines };
    }
  }
  const size = sizes[sizes.length - 1];
  return { size, lines: wrap(text, size, maxWidth).slice(0, Math.floor(maxHeight / (size * lineHeight))) };
}
