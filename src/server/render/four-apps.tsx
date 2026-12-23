import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { symbolGlyphs } from "@/components/ui/symbols";
import type { SymbolId } from "@/lib/product-icon";
import { cardSafe } from "@/lib/quote-fit";

export type AppTile = { name: string; /** The icon as a data address. */ image?: string; symbol?: SymbolId };
const size = { width: 1080, height: 1350 };
/** The app's own colors (tokens.css). A picture file can't read CSS variables. */
const look = { background: "#dceeff", tile: "#ffffff", text: "#242424" };
const icon = 260;
const cut = (name: string) => { const safe = cardSafe(name); return safe.length > 16 ? `${safe.slice(0, 15).trimEnd()}…` : safe; };

function Tile({ name, image, symbol }: AppTile) {
  const Glyph = symbol && symbolGlyphs[symbol];
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 28, width: 400 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: icon, height: icon, borderRadius: icon * 0.22, background: look.tile, overflow: "hidden", fontSize: 110 }}>
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- drawn into a picture, never shown as HTML */}
        {image ? <img src={image} width={icon} height={icon} /> : Glyph ? <Glyph width={120} height={120} color={look.text} /> : Array.from(cardSafe(name))[0]?.toUpperCase() ?? ""}
      </div>
      <div style={{ display: "flex", fontSize: 40, whiteSpace: "nowrap" }}>{cut(name)}</div>
    </div>
  );
}

/** A 1080x1350 PNG of four app icons with their names. The line stays in the post, where people can read it aloud. */
export async function fourAppsPng(apps: AppTile[]): Promise<Buffer> {
  const regular = await readFile(join(process.cwd(), "src/server/render/fonts/InterTight-Regular.ttf"));
  const image = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexWrap: "wrap", justifyContent: "center", alignContent: "center", rowGap: 110, columnGap: 40, background: look.background, color: look.text, fontFamily: "Inter Tight" }}>
        {apps.map((app, i) => <Tile key={i} {...app} />)}
      </div>
    ),
    { ...size, fonts: [{ name: "Inter Tight", data: regular, weight: 400, style: "normal" }] },
  );
  return Buffer.from(await image.arrayBuffer());
}
