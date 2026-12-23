/** The symbols a product can wear, in the order the picker shows them. */
export const symbols = {
  paw: "Paw", game: "Game", briefcase: "Briefcase", document: "Document", globe: "Globe", snowflake: "Snowflake", rocket: "Rocket", shop: "Shop",
  camera: "Camera", music: "Music", book: "Book", house: "House", leaf: "Leaf", lightning: "Lightning", chat: "Chat",
} as const;
export type SymbolId = keyof typeof symbols;
export const symbolIds = Object.keys(symbols) as SymbolId[];

/** Saved on the product as "letter", "symbol:paw" or "file:icon-….png". Null: nothing was chosen or found, so the letter shows. */
export const letterIcon = "letter";
export const symbolIcon = (id: SymbolId) => `symbol:${id}`;
export const fileIcon = (file: string) => `file:${file}`;

export type IconLook = { file?: string; symbol?: SymbolId };
/** Null when the value is not an icon at all. */
export function parseIcon(value: string): IconLook | null {
  if (value === letterIcon) return {};
  const symbol = symbolIds.find((id) => symbolIcon(id) === value);
  if (symbol) return { symbol };
  const file = /^file:(icon-[0-9a-f]{32}\.png)$/.exec(value)?.[1];
  return file ? { file } : null;
}

/** One picture to pick from. */
export type IconChoice = { value: string; label: string };
/** What the product's folder holds. `skipped` says why the only icon there was left out. */
export type FoundIcons = { pictures: IconChoice[]; skipped: "placeholder" | "blank" | null };
