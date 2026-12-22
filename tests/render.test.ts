import { describe, expect, test } from "bun:test";
import { card, cardSafe, fitQuote, lineHeight, textWidth } from "@/lib/quote-fit";
import { quoteCardPng } from "@/server/render/quote-card";

const longest = "I kept adding features because it felt safer than asking anyone if they wanted them. ".repeat(6).slice(0, 500);
const room = { width: card.width - card.padding * 2, height: card.height - card.padding * 2 - card.footer };

describe("quote card layout", () => {
  test("short text is large, the longest text shrinks and keeps every word", () => {
    expect(fitQuote("Ship the boring thing.").size).toBe(104);
    for (const text of [longest, "W".repeat(500), "one\n\n".repeat(20).trim()]) {
      const { size, lines } = fitQuote(text);
      expect(lines.length * size * lineHeight).toBeLessThanOrEqual(room.height);
      for (const line of lines) expect(textWidth(line, size)).toBeLessThanOrEqual(room.width);
      expect(lines.join("").replace(/\s/g, "")).toBe(text.replace(/\s/g, ""));
    }
  });

  test("drops emoji and letters the font can't draw, keeps Vietnamese", () => {
    expect(cardSafe("Xong rồi 🎉 được “thật”")).toBe("Xong rồi được “thật”");
  });
});

test("draws a 1080x1350 PNG with the longest allowed text", async () => {
  for (const template of ["card-light", "card-dark"] as const) {
    const png = await quoteCardPng(longest, "Tentacle", template);
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1350]);
    expect(png.length).toBeGreaterThan(10_000);
    if (process.env.CARD_OUT) await Bun.write(`${process.env.CARD_OUT}/${template}.png`, png);
  }
}, 30_000);
