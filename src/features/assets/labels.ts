import { kindLabels } from "@/lib/asset-kinds";
export { kindChoices, isKind, kindLabels } from "@/lib/asset-kinds";
import type { Asset } from "@/lib/types";

const day = 86_400_000;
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
