import "server-only";
import { languagesToFetch, storePageUrl, storeTargetFor, type StorePageEntry, type StorePagesData } from "@/lib/store-page";
import { inTurns, reach, SourceError } from "./http";
import { failedEntry, parseStorePage } from "./store-page-parse";

const maxHtmlBytes = 2 * 1024 * 1024;
const maxRedirects = 2;

function isAllowedStoreUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "apps.apple.com";
  } catch {
    return false;
  }
}

async function readBoundedText(response: Response): Promise<string> {
  const body = await response.text();
  if (body.length > maxHtmlBytes) throw new SourceError("unreadable", "The App Store page was larger than expected.");
  return body;
}

/** Fetches one App Store page, following up to 2 redirects that stay on apps.apple.com. */
async function fetchStoreHtml(startUrl: string): Promise<string> {
  let current = startUrl;
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    let response: Response;
    try {
      response = await fetch(reach(current), {
        method: "GET",
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(25_000),
        headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15" },
      });
    } catch {
      throw new SourceError("offline", "Can't reach the App Store. Check your internet connection.");
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      const next = location ? new URL(location, current).href : "";
      if (!isAllowedStoreUrl(next) || hop === maxRedirects) {
        throw new SourceError("unreadable", "The App Store redirected somewhere unexpected.");
      }
      current = next;
      continue;
    }
    if (response.status === 404) throw new SourceError("missing", "The App Store doesn't have this page.");
    if (response.status === 429) throw new SourceError("busy", "The App Store asked Tentacle to slow down.");
    if (response.status >= 500) throw new SourceError("offline", "The App Store has a problem right now.");
    if (!response.ok) throw new SourceError("unreadable", `The App Store refused the request (${response.status}).`);
    return readBoundedText(response);
  }
  throw new SourceError("unreadable", "The App Store redirected too many times.");
}

async function readOne(appId: string, language: string, previous: StorePageEntry | undefined): Promise<{ entry: StorePageEntry; fresh: boolean }> {
  const target = storeTargetFor(language);
  const url = storePageUrl(appId, language);
  try {
    const html = await fetchStoreHtml(url);
    const parsed = parseStorePage(html, language, target, url);
    if (!parsed.ok && previous?.ok) return { entry: previous, fresh: false };
    return { entry: parsed, fresh: parsed.ok };
  } catch (error) {
    if (previous?.ok) return { entry: previous, fresh: false };
    const message = error instanceof SourceError ? error.message : "Couldn't read this store page.";
    return { entry: failedEntry(language, target, url, message), fresh: false };
  }
}

/** Reads every requested language's store page. Keeps prior good rows when one read fails. */
export async function readStorePages(appId: string, languages: string[], before: StorePagesData | null): Promise<StorePagesData> {
  const list = languagesToFetch(languages);
  const prevByLang = new Map(before?.appId === appId ? before.pages.map((page) => [page.language, page]) : []);
  const results = await inTurns(list, 3, (language) => readOne(appId, language, prevByLang.get(language)));
  const anyFresh = results.some((item) => item.fresh);
  if (!anyFresh && before?.appId === appId && before.pages.some((page) => page.ok)) {
    throw new SourceError("offline", "Couldn't reach the App Store. Check your internet connection.");
  }
  return { appId, pages: results.map((item) => item.entry) };
}
