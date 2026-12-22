import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { card, cardSafe, fitQuote, lineHeight } from "@/lib/quote-fit";

export type CardTemplate = "card-light" | "card-dark";
/** The app's own colors (tokens.css). A picture file can't read CSS variables. */
const looks: Record<CardTemplate, { background: string; text: string; quiet: string }> = {
  "card-light": { background: "#f7f7f7", text: "#242424", quiet: "#6e6e6e" },
  "card-dark": { background: "#242424", text: "#ffffff", quiet: "#b8b8b8" },
};

const font = (file: string) => readFile(join(process.cwd(), "src/server/render/fonts", file));

/** A 1080x1350 PNG of a few words and the product's name. Works offline: only the bundled font is used. */
export async function quoteCardPng(text: string, signature: string, template: CardTemplate): Promise<Buffer> {
  const look = looks[template];
  const { size, lines } = fitQuote(cardSafe(text));
  const [regular, medium] = await Promise.all([font("InterTight-Regular.ttf"), font("InterTight-Medium.ttf")]);
  const image = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: card.padding, background: look.background, color: look.text, fontFamily: "Inter Tight" }}>
        <div style={{ display: "flex", flexDirection: "column", fontSize: size, fontWeight: 500, lineHeight, letterSpacing: "-0.02em" }}>
          {lines.map((line, i) => <div key={i} style={{ display: "flex", whiteSpace: "nowrap", height: size * lineHeight }}>{line}</div>)}
        </div>
        <div style={{ display: "flex", alignItems: "center", fontSize: 32, fontWeight: 400, color: look.quiet }}>{cardSafe(signature).slice(0, 48)}</div>
      </div>
    ),
    {
      width: card.width, height: card.height,
      fonts: [{ name: "Inter Tight", data: regular, weight: 400, style: "normal" }, { name: "Inter Tight", data: medium, weight: 500, style: "normal" }],
    },
  );
  return Buffer.from(await image.arrayBuffer());
}
