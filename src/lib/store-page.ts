import { languageName } from "./languages";

export type StoreShot = { id: string; url: string };

export type StorePageEntry = {
  language: string;
  country: string;
  locale: string | null;
  name: string | null;
  description: string | null;
  screenshots: StoreShot[];
  url: string;
  ok: boolean;
  problem: string | null;
};

export type StorePagesData = {
  appId: string;
  pages: StorePageEntry[];
};

/** Screenshots only prove whose files they are: "own" when none are the English ones, "some-english" when a few still are. */
export type StoreState = "base" | "translated" | "own" | "some-english" | "english" | "unknown";

export type StorePageRow = {
  language: string;
  label: string;
  name: string | null;
  nameState: StoreState;
  descriptionState: StoreState;
  screenshots: string[];
  screenshotCount: number;
  screenshotsState: StoreState;
  problem: string | null;
};

export type StoreTarget = { country: string; queryLang: string | null };

const countryByLang: Record<string, string> = {
  en: "us", "en-US": "us", "en-GB": "gb", "en-AU": "au", "en-CA": "ca",
  vi: "vn", es: "es", "es-MX": "mx", fr: "fr", "fr-CA": "ca", ja: "jp",
  zh: "cn", "zh-Hans": "cn", "zh-CN": "cn", "zh-Hant": "tw", "zh-TW": "tw", "zh-HK": "hk",
  de: "de", ko: "kr", th: "th", id: "id", ms: "my", fil: "ph", it: "it",
  pt: "br", "pt-BR": "br", "pt-PT": "pt", nl: "nl", ru: "ru", uk: "ua",
  pl: "pl", tr: "tr", ar: "sa", he: "il", hi: "in", sv: "se", da: "dk",
  nb: "no", fi: "fi", cs: "cz", sk: "sk", hu: "hu", ro: "ro", el: "gr",
  hr: "hr", bg: "bg",
};

const queryByLang: Record<string, string> = {
  zh: "zh-Hans", "zh-CN": "zh-Hans", "zh-TW": "zh-Hant", "zh-HK": "zh-Hant", pt: "pt-BR",
};

/** Picks the App Store country and `?l=` language to request. Falls back to `us` or the code's region. */
export function storeTargetFor(language: string): StoreTarget {
  const parts = language.split("-");
  const base = parts[0].toLowerCase();
  const region = parts.find((part, index) => index > 0 && /^[a-z]{2}$/i.test(part))?.toLowerCase();
  const country = countryByLang[language] ?? countryByLang[base] ?? region ?? "us";
  if (base === "en") return { country, queryLang: null };
  return { country, queryLang: queryByLang[language] ?? language };
}

export function storePageUrl(appId: string, language: string): string {
  const { country, queryLang } = storeTargetFor(language);
  const query = queryLang ? `?l=${encodeURIComponent(queryLang)}` : "";
  return `https://apps.apple.com/${country}/app/id${encodeURIComponent(appId)}${query}`;
}

export const isBaseEnglish = (language: string) => language.toLowerCase().split(/[-_]/)[0] === "en";

/** Only Apple's own image CDN over HTTPS is trusted for store screenshots. */
export function isAppleImage(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && (url.hostname === "mzstatic.com" || url.hostname.endsWith(".mzstatic.com"));
  } catch {
    return false;
  }
}

const uuidRe = /\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\//i;

/** Stable asset ID from an mzstatic screenshot URL so different sizes/formats match the same image. */
export function storeShotId(rawUrl: string): string | null {
  if (!isAppleImage(rawUrl)) return null;
  const path = new URL(rawUrl).pathname;
  const uuid = uuidRe.exec(path)?.[1];
  if (uuid) return uuid.toLowerCase();
  const segments = path.split("/").filter(Boolean);
  return segments.length >= 2 ? segments.slice(0, -1).join("/").toLowerCase() : path.toLowerCase();
}

/** Converts an Apple artwork template URL into a safe phone-sized thumbnail URL. */
export function storeShotThumb(rawUrl: string): string | null {
  const filled = rawUrl.replace(/\{w\}x\{h\}\{c\}\.\{f\}/gi, "230x499bb.webp");
  return isAppleImage(filled) ? filled : null;
}

const cleanText = (value: string) => value.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();

function compareText(value: string | null, english: string | null): StoreState {
  if (!value?.trim() || !english?.trim()) return "unknown";
  return cleanText(value) === cleanText(english) ? "english" : "translated";
}

function compareShots(shots: StoreShot[], english: StoreShot[]): StoreState {
  if (!shots.length || !english.length) return "unknown";
  const englishIds = new Set(english.map((shot) => shot.id));
  const sameCount = shots.filter((shot) => englishIds.has(shot.id)).length;
  if (sameCount === shots.length) return "english";
  return sameCount ? "some-english" : "own";
}

function statesFor(language: string, entry: StorePageEntry, english: StorePageEntry) {
  if (language === english.language) {
    return {
      nameState: entry.name ? "base" as const : "unknown" as const,
      descriptionState: entry.description ? "base" as const : "unknown" as const,
      screenshotsState: entry.screenshots.length ? "base" as const : "unknown" as const,
    };
  }
  return {
    nameState: compareText(entry.name, english.name),
    descriptionState: compareText(entry.description, english.description),
    screenshotsState: compareShots(entry.screenshots, english.screenshots),
  };
}

function rowFor(language: string, entry: StorePageEntry | undefined, english: StorePageEntry | null): StorePageRow {
  const usable = entry?.ok ? entry : null;
  const states = english?.ok && usable
    ? statesFor(language, usable, english)
    : { nameState: "unknown" as const, descriptionState: "unknown" as const, screenshotsState: "unknown" as const };
  return {
    language,
    label: languageName(language),
    name: usable?.name ?? null,
    screenshots: usable ? usable.screenshots.slice(0, 3).map((shot) => shot.url) : [],
    screenshotCount: usable?.screenshots.length ?? 0,
    problem: entry?.problem ?? null,
    ...states,
  };
}

/** Ensures the reference English code is included in the fetch list. */
export function languagesToFetch(languages: string[]): string[] {
  const unique = [...new Set(languages.filter(Boolean))];
  if (!unique.length) return ["en"];
  return unique.some(isBaseEnglish) ? unique : ["en", ...unique];
}

/** Compares each product language's store page against the product's English page. */
export function compareStorePages(languages: string[], saved: StorePagesData | null): StorePageRow[] {
  const list = languages.length ? [...new Set(languages)] : ["en"];
  const byLang = new Map((saved?.pages ?? []).map((page) => [page.language, page]));
  const english = byLang.get("en") ?? [...byLang.values()].find((page) => isBaseEnglish(page.language)) ?? null;
  const ordered = english && list.includes(english.language)
    ? [english.language, ...list.filter((code) => code !== english.language)]
    : list;
  return ordered.map((language) => rowFor(language, byLang.get(language), english));
}
