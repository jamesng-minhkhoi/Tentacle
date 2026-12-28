import { isBaseEnglish, storeShotId, storeShotThumb, type StorePageEntry, type StoreShot, type StoreTarget } from "@/lib/store-page";

const jsonLdRe = /<script\b[^>]*\bid=["']?software-application["']?[^>]*>([\s\S]*?)<\/script>/i;
const serverDataRe = /<script\b[^>]*\bid=["']?serialized-server-data["']?[^>]*>([\s\S]*?)<\/script>/i;
const metaRe = /<meta\b[^>]*>/gi;
const attrRe = /([a-z:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;

function readMeta(html: string, name: string): string | null {
  const target = name.toLowerCase();
  for (const match of html.matchAll(metaRe)) {
    const attrs = new Map<string, string>();
    for (const attr of match[0].matchAll(attrRe)) {
      attrs.set(attr[1].toLowerCase(), attr[2] ?? attr[3] ?? attr[4] ?? "");
    }
    if (attrs.get("property")?.toLowerCase() === target || attrs.get("name")?.toLowerCase() === target) {
      return attrs.get("content")?.trim() || null;
    }
  }
  return null;
}

function readAppJson(html: string): { name: string | null; description: string | null } {
  const raw = jsonLdRe.exec(html)?.[1];
  if (!raw) return { name: null, description: null };
  try {
    const parsed = JSON.parse(raw) as { name?: unknown; description?: unknown };
    const name = typeof parsed.name === "string" && parsed.name.trim() ? parsed.name.trim() : null;
    const description = typeof parsed.description === "string" && parsed.description.trim() ? parsed.description.trim() : null;
    return { name, description };
  } catch {
    return { name: null, description: null };
  }
}

type ShelfMapping = Record<string, { items?: { screenshot?: { template?: unknown } }[] }>;

function findShelfMapping(value: unknown, depth = 0): ShelfMapping | null {
  if (!value || typeof value !== "object" || depth > 8) return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findShelfMapping(item, depth + 1);
      if (found) return found;
    }
    return null;
  }
  const record = value as Record<string, unknown>;
  if (record.shelfMapping && typeof record.shelfMapping === "object" && !Array.isArray(record.shelfMapping)) {
    return record.shelfMapping as ShelfMapping;
  }
  for (const key of ["data", "pageData", "result"]) {
    const found = findShelfMapping(record[key], depth + 1);
    if (found) return found;
  }
  return null;
}

function shotFromItem(item: { screenshot?: { template?: unknown } } | null | undefined): StoreShot | null {
  const template = item?.screenshot?.template;
  if (typeof template !== "string") return null;
  const url = storeShotThumb(template);
  const id = url ? storeShotId(url) : null;
  return url && id ? { id, url } : null;
}

function extractShots(html: string): StoreShot[] {
  const raw = serverDataRe.exec(html)?.[1];
  if (!raw) return [];
  try {
    const mapping = findShelfMapping(JSON.parse(raw));
    const items = mapping?.product_media_phone_?.items ?? mapping?.product_media_pad_?.items ?? [];
    const seen = new Set<string>();
    const shots: StoreShot[] = [];
    for (const shot of items.map(shotFromItem)) {
      if (!shot || seen.has(shot.id)) continue;
      seen.add(shot.id);
      shots.push(shot);
    }
    return shots;
  } catch {
    return [];
  }
}

const localeParts = (value: string) => value.replaceAll("_", "-").toLowerCase().split("-").filter(Boolean);

/** Confirms the returned page's `og:locale` matches the language that was requested. */
export function localeMatches(locale: string | null, requested: string): boolean {
  if (!locale) return isBaseEnglish(requested);
  const got = localeParts(locale);
  const want = localeParts(requested);
  if (!got.length || !want.length || got[0] !== want[0]) return false;
  const script = (parts: string[]) => parts.find((part, index) => index > 0 && /^[a-z]{4}$/.test(part));
  const wantScript = script(want);
  const gotScript = script(got);
  return !wantScript || !gotScript || wantScript === gotScript;
}

export function failedEntry(language: string, target: StoreTarget, url: string, problem: string): StorePageEntry {
  return { language, country: target.country, locale: null, name: null, description: null, screenshots: [], url, ok: false, problem };
}

/** Parses untrusted App Store HTML into name, description, locale and iPhone screenshots. */
export function parseStorePage(html: string, language: string, target: StoreTarget, url: string): StorePageEntry {
  const locale = readMeta(html, "og:locale");
  if (!localeMatches(locale, target.queryLang ?? language)) {
    const problem = locale && isBaseEnglish(locale) && !isBaseEnglish(language)
      ? "The App Store sent back the English page instead."
      : "The App Store didn't return this language.";
    return { ...failedEntry(language, target, url, problem), locale };
  }
  const { name, description } = readAppJson(html);
  const screenshots = extractShots(html);
  const ok = Boolean(name || description || screenshots.length);
  return {
    language,
    country: target.country,
    locale,
    name,
    description,
    screenshots,
    url,
    ok,
    problem: ok ? null : "Tentacle couldn't read this store page.",
  };
}
