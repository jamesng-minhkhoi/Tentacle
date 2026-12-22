import { keywordLimit, type ClaimCheck, type Fix, type Keywords, type PageRow, type SitePages, type SiteStatus } from "@/lib/search";

/** Roughly how often each place on Google's first page is clicked. Only used to put fixes in order, never shown. */
const usualClicks = [0.28, 0.15, 0.1, 0.07, 0.05, 0.04, 0.035, 0.03, 0.025, 0.02];
const enough = 30; // times shown in 28 days; below this, luck decides
const number = (value: number) => Math.round(value).toLocaleString("en-US");
const percent = (part: number) => `${(part * 100).toFixed(part < 0.1 ? 1 : 0)}%`;

const nameOf = (page: string, site: SitePages | null) => {
  const title = site?.pages.find((p) => p.url.replace(/\/$/, "") === page.replace(/\/$/, ""))?.title;
  const path = decodeURIComponent(new URL(page).pathname);
  return title || (path === "/" ? "your home page" : path);
};

/** Pages high enough to be seen, but clicked less than half as often as that place usually is. */
function weakTitles(rows: PageRow[], site: SitePages | null): Fix[] {
  return [...Map.groupBy(rows, (r) => r.page)].flatMap(([page, all]) => {
    const shown = all.reduce((sum, r) => sum + r.impressions, 0);
    const clicks = all.reduce((sum, r) => sum + r.clicks, 0);
    const place = all.reduce((sum, r) => sum + r.position * r.impressions, 0) / (shown || 1);
    const usual = usualClicks[Math.round(place) - 1];
    if (shown < enough || !usual || clicks / shown >= usual / 2) return [];
    return [{ id: `title:${page}`, kind: "title" as const, page, query: all.toSorted((a, b) => b.impressions - a.impressions)[0].query, gain: shown * usual - clicks,
      title: `Rewrite the title of “${nameOf(page, site)}”`, reason: `Google · shown ${number(shown)} times, clicked ${percent(clicks / shown)}` }];
  });
}

/** Searches where the site sits just after the first page. */
const nearlyThere = (rows: PageRow[]): Fix[] => rows.filter((r) => r.position > 10.5 && r.position <= 20 && r.impressions >= enough).map((r) => ({
  id: `answer:${r.page} ${r.query}`, kind: "answer", page: r.page, query: r.query, gain: r.impressions * 0.03,
  title: `Answer “${r.query}” in the first paragraph`, reason: `Google · position ${Math.round(r.position)}, just after page one`,
}));

const split = (value: string) => value.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Apple already searches the name and subtitle, so repeating their words in the keywords wastes room. */
export function repeated({ keywords, name, subtitle }: Keywords) {
  const known = new Set(split(`${name} ${subtitle}`));
  return keywords.split(",").map((k) => k.trim()).filter((k) => k && split(k).every((word) => known.has(word)));
}

export function localeName(locale: string) {
  try { return new Intl.DisplayNames("en", { type: "language" }).of(locale) ?? locale; } catch { return locale; }
}

const wastedKeywords = (list: Keywords[]): Fix[] => list.flatMap((k) => {
  const again = repeated(k);
  const free = keywordLimit - k.keywords.length;
  const wasted = again.join(",").length;
  if (!wasted && free < 15) return [];
  const where = `the ${localeName(k.locale)} keywords`;
  return [{ id: `keywords:${k.locale}`, kind: "keywords" as const, locale: k.locale, gain: (wasted + Math.max(free, 0)) / 4,
    title: wasted ? `Swap ${again.length} repeated ${again.length === 1 ? "word" : "words"} in ${where}` : `Use the free space in ${where}`,
    reason: `App Store · ${wasted ? `${wasted} of ${keywordLimit} characters repeat the name` : `${free} of ${keywordLimit} characters are empty`}` }];
});

function siteFixes(site: SitePages | null): Fix[] {
  if (!site) return [];
  const blocked: Fix[] = site.blocked.length ? [{ id: "robots", kind: "robots", gain: 1e6, title: `Let ${site.blocked.join(" and ")} read your site`, reason: "AI answers · robots.txt keeps them out" }] : [];
  const missing: Fix[] = site.llms === null ? [{ id: "llms-new", kind: "llms-new", gain: 2, title: "Add an llms.txt file", reason: "AI answers · tells assistants what the product does" }] : [];
  return [...blocked, ...missing];
}

export const claimFix = (c: { claim: string }): Fix => ({ id: `llms-claim:${c.claim}`, kind: "llms-claim", gain: 500, title: `Correct “${c.claim}” in llms.txt`, reason: "AI answers · the product doesn't do this" });

const statusWords: Record<number, string> = { 402: "hosting asks for payment", 404: "the home page is missing", 403: "visitors are refused" };
export const downReason = (status: SiteStatus) => (status.status === null ? "It doesn't answer" : `Answers ${status.status}${statusWords[status.status] ? `, ${statusWords[status.status]}` : ""}`);

export type Findings = { status: SiteStatus | null; site: SitePages | null; claims: ClaimCheck | null; pages: PageRow[]; keywords: Keywords[]; siteName: string | null };

/** Most to gain first. What was approved or set aside stays out. */
export function rankFixes(f: Findings, done: Record<string, number>): Fix[] {
  const down: Fix[] = f.status && !f.status.up ? [{ id: "site-down", kind: "site-down", gain: 1e9, title: `Bring ${f.siteName ?? "your website"} back online`, reason: `Website · ${downReason(f.status).toLowerCase()}` }] : [];
  return [...down, ...siteFixes(f.site), ...(f.claims?.claims ?? []).map(claimFix), ...weakTitles(f.pages, f.site), ...nearlyThere(f.pages), ...wastedKeywords(f.keywords)]
    .filter((fix) => !done[fix.id]).sort((a, b) => b.gain - a.gain);
}
