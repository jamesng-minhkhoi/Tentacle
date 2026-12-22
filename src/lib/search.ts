/** What Tentacle keeps about how people find a product. Days are the source's own calendar days. Null always means unknown, never zero. */
export type SearchSource = "google" | "apple" | "cloudflare";
export type DayCount = { day: string; value: number };
export type QueryRow = { query: string; clicks: number; impressions: number; position: number };
export type PageRow = QueryRow & { page: string };

export type SiteStatus = { up: boolean; status: number | null; checkedAt: number };
export type PageFacts = { url: string; title: string; readable: boolean; answersFirst: boolean };
export type SitePages = {
  /** Names of assistants that robots.txt keeps out. */ blocked: string[];
  llms: string | null; pages: PageFacts[]; /** Pages in the sitemap, when more exist than were checked. */ listed: number;
};
export type StoreListing = { name: string; rating: number | null; ratings: number; url: string };
export type Keywords = { locale: string; name: string; subtitle: string; keywords: string };
export type AppleData = { reviews: { at: number; rating: number }[] | null; keywords: Keywords[] | null };
export type GoogleData = { property: string | null; queries: Record<string, QueryRow[]>; pages: PageRow[]; play: boolean };
/** Something llms.txt says that the product's own files contradict. `after` replaces `before`. */
export type Claim = { claim: string; why: string; before: string; after: string };
export type ClaimCheck = { claims: Claim[]; checkedAt: number };

export type FixKind = "robots" | "llms-new" | "llms-claim" | "title" | "answer" | "keywords";
export type Fix = { id: string; kind: FixKind | "site-down"; title: string; reason: string; gain: number; page?: string; query?: string; locale?: string };
export type FixDraft = { label: string; before: string; after: string; why: string; /** Where approving saves it. Null means it can only be copied. */ file: string | null; folder: string | null; max: number; /** Set while the change is in the file. */ applied?: string };

export const searchPeriods = [7, 28, 90];
export const keywordLimit = 100;

const day = 86_400_000;
export const addDays = (key: string, days: number) => new Date(Date.parse(`${key}T00:00Z`) + days * day).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => {
  const list: string[] = [];
  for (let at = from; at <= to; at = addDays(at, 1)) list.push(at);
  return list;
};
export const host = (url: string) => new URL(url).hostname.replace(/^www\./, "");
