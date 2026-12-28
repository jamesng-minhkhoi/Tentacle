/** Places to promote a product: what they are, which products they suit, and how they read on screen. */
export const fitLabels = { mac: "Mac", ios: "iOS", android: "Android", web: "Web", game: "Game", "open-source": "Open source", "dev-tool": "Developer tool", ai: "AI" } as const;
export type Fit = keyof typeof fitLabels;
export const fitIds = Object.keys(fitLabels) as Fit[];

export const kindLabels = {
  launch: "Launch site", directory: "Directory", store: "Store or portal", x: "X", threads: "Threads", "facebook-group": "Facebook group",
  "facebook-page": "Facebook page", subreddit: "Subreddit", youtube: "YouTube", tiktok: "TikTok", instagram: "Instagram",
  chat: "Chat server", newsletter: "Newsletter", podcast: "Podcast", press: "Press", forum: "Forum", "github-list": "GitHub list",
  event: "Event or jam", publisher: "Game publisher", social: "Community", video: "Video", other: "Other",
} as const;
export type PlaceKind = keyof typeof kindLabels;
export const regionLabels = { global: "English and worldwide", vietnam: "Tiếng Việt" } as const;
export type Region = keyof typeof regionLabels;
export const costLabels = { free: "Free", freemium: "Free and paid", paid: "Paid", unknown: "Cost not known" } as const;
export type Cost = keyof typeof costLabels;
export const barrierLabels = { none: "Open", low: "Easy", medium: "Some work", high: "Hard" } as const;
export type Barrier = keyof typeof barrierLabels;
export const checkedLabels: Record<string, string> = {
  official: "Read on its own page", secondhand: "Rules from another guide", link: "Link works, rules not read", blocked: "Site blocked the check",
  unverified: "Not checked yet",
};

export type Place = {
  id: string; name: string; url: string; submitUrl: string | null; region: Region; kind: PlaceKind; cost: Cost; barrier: Barrier; fits: Fit[];
  audience: string | null; requirements: string | null; rules: string | null; bestFormat: string | null; priority: number; verified: string;
  checked: string | null;
};
export type UseState = "todo" | "later" | "posted";
export type PlaceUse = {
  placeId: string; productId: string; state: UseState; postedAt: number | null; link: string | null; result: string | null; text: string | null;
};
export type PlaceView = "best" | "mine" | "skip";
export type Filters = { view: PlaceView; q: string; kind: PlaceKind | null; region: Region | null; cost: Cost | null };

export const suits = (place: Pick<Place, "fits">, fits: Fit[]) => place.fits.some((f) => fits.includes(f));

/** "2.7K members, 195 posts (27 Dec)" reads as "2.7K members" in a row; the open place has the rest. */
export const shortAudience = (audience: string | null) => audience?.split(/, | \(|\. |; /)[0] ?? null;

/** The line under a place's name. */
export function placeMeta(p: Pick<Place, "kind" | "region" | "audience" | "barrier">) {
  return [kindLabels[p.kind], p.region === "vietnam" ? regionLabels.vietnam : null, shortAudience(p.audience), barrierLabels[p.barrier]]
    .filter(Boolean).join(" · ");
}

/** A first guess at what a product is, used until the owner says otherwise. */
export function guessFits(modules: string[], knowledgeKind: string): Fit[] {
  const fits: Fit[] = [];
  if (modules.includes("website")) fits.push("web");
  if (modules.includes("mobile")) fits.push("ios", "android");
  if (knowledgeKind === "game") fits.push("game");
  return fits.length ? fits : ["web"];
}

export function isWebAddress(value: string) {
  try { return ["http:", "https:"].includes(new URL(value).protocol); } catch { return false; }
}
