import type { AssetKind } from "./types";

export const kindLabels: Record<AssetKind, string> = {
  logo: "Logo", art: "Character art", screenshot: "Screenshot", photo: "Your photo", recording: "Recording", quote: "Quote", moment: "Moment",
};
export const kindChoices = (["logo", "art", "screenshot", "photo", "recording"] as const).map((value) => ({ value, label: kindLabels[value] }));
export const isKind = (value: unknown): value is AssetKind => typeof value === "string" && Object.hasOwn(kindLabels, value);

/** "app-icon_2.png" becomes "App icon 2". */
export function nameFromFile(file: string): string {
  const words = file.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim() ?? "";
  return (words.charAt(0).toUpperCase() + words.slice(1)).slice(0, 80) || "Untitled";
}

/** A first guess the owner can change. */
export function guessKind(file: string, mime: string): AssetKind {
  if (mime.startsWith("video/")) return "recording";
  if (/logo|icon/i.test(file)) return "logo";
  if (/mascot|character|art\b/i.test(file)) return "art";
  if (/screen|simulator|cleanshot/i.test(file)) return "screenshot";
  return mime === "image/png" ? "screenshot" : "photo";
}
