import type { PostPart } from "./types";

const storeHosts = new Set(["apps.apple.com", "itunes.apple.com"]);
const slugPart = (value: string | null | undefined) =>
  (value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** The numeric Apple App ID inside an App Store URL, or null for any other link. */
export function appStoreId(value: string): string | null {
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol) || !storeHosts.has(url.hostname.toLowerCase())) return null;
    return /\/id(\d+)(?:\/|$)/.exec(url.pathname)?.[1] ?? null;
  } catch {
    return null;
  }
}

export type CampaignOptions = {
  provider: string | null | undefined;
  ownAppId: string | null | undefined;
  channel?: string | null;
  formatName?: string | null;
  language?: string | null;
};

/** Campaign token like "threads-thread-with-a-list-vi": lowercase letters, digits and dashes, 40 at most. */
export function campaignToken({ channel, formatName, language }: Pick<CampaignOptions, "channel" | "formatName" | "language">): string {
  const raw = [channel, formatName, language].map(slugPart).filter(Boolean).join("-");
  return (raw || "post").slice(0, 40).replace(/-+$/, "") || "post";
}

/** Adds pt, ct and mt=8 to this product's own App Store link. Never touches another app's link. Idempotent. */
export function tagStoreLink(raw: string, options: CampaignOptions): string {
  const provider = options.provider?.trim() ?? "";
  if (!/^\d+$/.test(provider) || !options.ownAppId) return raw;
  if (appStoreId(raw) !== options.ownAppId) return raw;
  const url = new URL(raw);
  const ct = campaignToken(options);
  if (url.searchParams.get("pt") === provider && url.searchParams.get("ct") === ct && url.searchParams.get("mt") === "8") return raw;
  url.searchParams.set("pt", provider);
  url.searchParams.set("ct", ct);
  url.searchParams.set("mt", "8");
  return url.toString();
}

const urlPattern = /https?:\/\/[^\s<>()]+/gi;
const trailingPunctuation = /[.,!?;:'"”’\]]+$/;

/** Tags this product's own App Store links inside free text, keeping trailing punctuation outside the URL. */
export function tagStoreLinksInText(text: string, options: CampaignOptions): string {
  if (!options.provider || !/^\d+$/.test(options.provider.trim()) || !options.ownAppId) return text;
  return text.replace(urlPattern, (match) => {
    const tail = trailingPunctuation.exec(match)?.[0] ?? "";
    const url = tail ? match.slice(0, -tail.length) : match;
    return `${tagStoreLink(url, options)}${tail}`;
  });
}

export function tagStoreLinksInParts(parts: PostPart[], options: CampaignOptions): PostPart[] {
  if (!options.provider || !/^\d+$/.test(options.provider.trim()) || !options.ownAppId) return parts;
  return parts.map((p) => ({ ...p, text: tagStoreLinksInText(p.text, options) }));
}
