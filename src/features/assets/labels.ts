import type { Asset, AssetKind } from "@/lib/types";

const day = 86_400_000;
export const kindLabels: Record<AssetKind, string> = {
  logo: "Logo", art: "Character art", screenshot: "Screenshot", photo: "Your photo", recording: "Recording", quote: "Quote", moment: "Moment",
};
export const kindChoices = (["logo", "art", "screenshot", "photo", "recording", "quote"] as const).map((value) => ({ value, label: kindLabels[value] }));
export const isKind = (value: unknown): value is AssetKind => typeof value === "string" && Object.hasOwn(kindLabels, value);

function ago(at: number, now: number): string {
  const minutes = Math.floor((now - at) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  const days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / day);
  if (days < 1 || hours < 6) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  return days === 1 ? "yesterday" : `${days} days ago`;
}

export type AssetView = Pick<Asset, "id" | "name" | "kind" | "file" | "mime" | "text"> & { detail: string; isNew: boolean };

/** Quotes and moments are news for two weeks, then join everything else. */
export function toView(asset: Asset, now: number, recentDays: number): AssetView {
  const { id, name, kind, file, mime, text, usedCount } = asset;
  const isNew = (kind === "moment" || kind === "quote") && now - asset.createdAt < recentDays * day;
  const from = kind === "moment" ? "From Development" : "You saved this";
  const used = usedCount > 0 ? ` · used in ${usedCount} post${usedCount === 1 ? "" : "s"}` : "";
  return { id, name, kind, file, mime, text, isNew, detail: isNew ? `${from} · ${ago(asset.createdAt, now)}` : `${kindLabels[kind]}${used}` };
}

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
