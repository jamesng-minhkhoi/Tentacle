import "server-only";
import { host, type PageFacts, type SitePages, type SiteStatus } from "@/lib/search";
import { ask, inTurns, reach, SourceError } from "./http";
import { articleText, blockedBots, parsePage } from "./read-page";

const maxPages = 60;
const agent = { "User-Agent": "Mozilla/5.0 (compatible; Tentacle site check)" };

/** Down is an answer. No answer at all only counts as down when the rest of the internet works. */
export async function readStatus(site: string, now = Date.now()): Promise<SiteStatus> {
  try {
    const response = await fetch(reach(site), { headers: agent, signal: AbortSignal.timeout(15_000), cache: "no-store" });
    await response.body?.cancel();
    return { up: response.ok, status: response.status, checkedAt: now };
  } catch {
    await ask("the internet", "https://www.apple.com/library/test/success.html");
    return { up: false, status: null, checkedAt: now };
  }
}

/** Text of one file on the site, or null when it isn't there. Never follows a link to another website. */
async function text(site: string, address: string): Promise<string | null> {
  const url = new URL(address, site);
  if (host(url.href) !== host(site)) return null;
  let response: Response;
  try {
    response = await fetch(reach(url.href), { headers: agent, signal: AbortSignal.timeout(20_000), cache: "no-store" });
  } catch { throw new SourceError("offline", `Can't reach ${host(site)}.`); }
  if (response.status >= 500 || response.status === 402) throw new SourceError("offline", `${host(site)} is down.`);
  return response.ok ? (await response.text()).slice(0, 2_000_000) : null;
}

const plain = (value: string | null) => (value && !/^\s*<(!doctype|html)/i.test(value) ? value : null);
const links = (xml: string) => [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1].replaceAll("&amp;", "&"));

async function pageList(site: string, robots: string | null): Promise<string[]> {
  const first = robots?.match(/^\s*sitemap:\s*(\S+)/im)?.[1] ?? "/sitemap.xml";
  const top = links(await text(site, first) ?? "");
  const maps = top.filter((l) => /\.xml(\?|$)/.test(l)).slice(0, 5);
  const more = await inTurns(maps, 3, async (l) => links(await text(site, l) ?? ""));
  const all = [...top.filter((l) => !maps.includes(l)), ...more.flat()].filter((l) => URL.canParse(l) && host(l) === host(site));
  return [...new Set(all.length ? all : [new URL("/", site).href])];
}

/** Reads the site the way an AI crawler does: plain files, no JavaScript. */
export async function readSitePages(site: string): Promise<SitePages> {
  const robots = plain(await text(site, "/robots.txt"));
  const llms = plain(await text(site, "/llms.txt"));
  const listed = await pageList(site, robots);
  const pages = await inTurns(listed.slice(0, maxPages), 4, async (url): Promise<PageFacts> => {
    const html = await text(site, url) ?? "";
    return { url, ...parsePage(html) };
  });
  return { blocked: blockedBots(robots ?? ""), llms, pages, listed: listed.length };
}

export const readArticle = async (site: string, page: string) => articleText(await text(site, page) ?? "");
