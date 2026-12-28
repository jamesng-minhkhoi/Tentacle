import "server-only";
import { host, type AppleData, type ClaimCheck, type GoogleData, type SitePages, type SiteStatus, type StoreListing } from "@/lib/search";
import { languagesToFetch, type StorePagesData } from "@/lib/store-page";
import { dayKey } from "@/lib/days";
import { productLanguages } from "@/lib/languages";
import { isOn } from "@/lib/modules";
import type { Product } from "@/lib/types";
import { isUserError, UserError } from "../action";
import { getProduct } from "../db/products";
import { freshFor } from "../freshness";
import { lastDeploy } from "../github";
import { parseAppleKey, readApple, readListing, type AppleKey } from "./apple";
import { applyDraft, checkClaims, doneFixes, draftFor, markFix, undoDraft } from "./drafts";
import { findPlace, type Place } from "./folder";
import { readGoogle } from "./google";
import { beginSignIn, finishSignIn, hasClient, keepBucket, keepClient, parseBucket, parseGoogleClient, productIdIn, readBucket, readNote, takeWaiting, writeNote, type GoogleKey } from "./google-sign-in";
import { askJson, searchStandIn, SourceError } from "./http";
import { rankFixes } from "./rank";
import { clearDays, lastDay, listDays, readKey, readSaved, refreshPart, save, saveDays, writeKey } from "./saved";
import { readSitePages, readStatus } from "./site";
import { readStorePages } from "./store-page";

export { hasClient as hasGoogleClient };
export { applyDraft, markFix, undoDraft };
export type { SourceState } from "./saved";
type Listing = StoreListing & { appId: string };
type Deploy = { at: number | null };
type CloudflareKey = { token: string; account: string };

const languagesOf = (product: Product) => languagesToFetch(productLanguages(product));

async function refreshStorePages(product: Product) {
  const listing = (await readSaved<Listing>(product.id, "listing"))?.data;
  if (!listing?.appId) return false;
  const languages = languagesOf(product);
  const scope = [...languages].sort().join(",");
  const before = await readSaved<StorePagesData>(product.id, "store-pages");
  const complete = before?.data.appId === listing.appId && languages.every((lang) => before.data.pages.some((page) => page.language === lang));
  const fetchedAt = !before ? null : complete ? before.fetchedAt : 0;
  return refreshPart<StorePagesData>(product, "store-pages", freshFor.search, (prev) => readStorePages(listing.appId, languages, prev), { scope, fetchedAt });
}

const placeOf = async (product: Product) => {
  await refreshPart<Place>(product, "place", freshFor.deploys, () => findPlace(product));
  // Nothing is saved when the folder changed during the look, so this one read uses what it found itself.
  return (await readSaved<Place>(product.id, "place"))?.data ?? findPlace(product);
};

async function pullGoogle(product: Product, key: GoogleKey, before: GoogleData | null) {
  const place = await placeOf(product);
  const site = isOn(product, "website") ? product.siteUrl : null;
  const playApp = isOn(product, "mobile") ? place.playApp : null;
  const read = await readGoogle(key, { site, playApp, lastClick: before ? await lastDay(product.id, "google", "clicks") : null, before });
  // The half that is switched off isn't read, and keeps what it had.
  if (before && !isOn(product, "website")) Object.assign(read.data, { property: before.property, queries: before.queries, pages: before.pages });
  if (before && !isOn(product, "mobile")) read.data.play = before.play;
  return { ...read, store: async () => {
    if (!before || before.property !== read.data.property) await clearDays(product.id, "google", "clicks");
    await saveDays(product.id, "google", "clicks", read.clicks);
    await saveDays(product.id, "google-play", "installs", read.installs);
  } };
}

async function pullApple(product: Product, key: AppleKey, first: boolean) {
  const { bundleId } = await placeOf(product);
  const listing = bundleId ? await readListing(bundleId) : null;
  if (!listing) throw new SourceError("missing", bundleId ? `The US App Store has no app with the ID ${bundleId}.` : "Tentacle can't find an App Store ID in this product's folder. It looks for bundleIdentifier in app.json.");
  return readApple(key, listing.appId, first ? null : await lastDay(product.id, "app-store", "installs"));
}

async function cloudflareDeploy({ token, account }: CloudflareKey, worker: string | null): Promise<Deploy> {
  if (!worker) throw new SourceError("missing", "Tentacle can't find this website's Cloudflare name. It looks for a name in wrangler.jsonc in the site's folder.");
  const scripts = `https://api.cloudflare.com/client/v4/accounts/${account}/workers/scripts`;
  try {
    const { result } = await askJson<{ result?: { deployments?: { created_on: string }[] } }>("Cloudflare", `${scripts}/${worker}/deployments`, { token });
    const at = result?.deployments?.[0]?.created_on;
    return { at: at ? Date.parse(at) : null };
  } catch (error) {
    if (!(error instanceof SourceError && error.kind === "missing")) throw error;
    await askJson("Cloudflare", scripts, { token }); // The key and account are fine if this works: the site just isn't deployed there yet.
    return { at: null };
  }
}

/** Checks a key by reading with it. A key that fails changes nothing. */
async function connecting<T>(work: () => Promise<T>): Promise<T> {
  try { return await work(); } catch (error) {
    if (error instanceof SourceError) throw new UserError(error.message);
    throw error;
  }
}

/** Kept once for every product. Nothing is asked of Google until someone signs in with it. */
export async function saveGoogleClient(client: string, secret: string) {
  const found = parseGoogleClient(client, secret);
  if (!found) throw new UserError("Check the client ID and secret. The ID ends in .apps.googleusercontent.com.");
  await keepClient(found);
}

/** The first step. A product with an app on Google Play also gives its bucket. */
export const startGoogle = (product: Product, bucket: string | null, port: string) => connecting(async () => {
  if (!(await hasClient())) throw new UserError("Add a Google client ID and secret in Settings first. You do that once for every product.");
  if (bucket !== null) {
    const name = parseBucket(bucket);
    if (!name) throw new UserError("Check the bucket name. It starts with pubsite.");
    await keepBucket(product.id, name);
  }
  return beginSignIn(product, port);
});

/** The second step, when Google sends the owner back. A sign-in that can't read the numbers changes nothing. Returns the product it was for. */
export async function answerGoogle(state: string, code: string | null): Promise<Product | null> {
  const product = await getProduct(productIdIn(state));
  if (!product) return null;
  try {
    const waiting = await takeWaiting(product, state);
    if (!waiting) return product;
    if (!code) throw new SourceError("permission", "You left Google's page before allowing it. Sign in again when you're ready.");
    const key = await finishSignIn(waiting, code);
    const read = await pullGoogle(product, key, null);
    await writeKey(product.id, "google", key);
    await read.store();
    await save(product, "google", read.data);
  } catch (error) {
    if (!(error instanceof SourceError)) console.error(error);
    await writeNote(product.id, error instanceof SourceError ? error.message : "Something went wrong. Sign in again.");
  }
  return product;
}

export const connectApple = (product: Product, input: { issuer: string; keyId: string; vendor: string; key: string }) => connecting(async () => {
  const key = searchStandIn() ? { ...input } : parseAppleKey(input);
  if (!key) throw new UserError("One of these doesn't look right. Check the issuer ID, key ID and vendor number, and paste everything in the .p8 file.");
  const { data, installs } = await pullApple(product, key, true);
  await writeKey(product.id, "apple", key);
  await clearDays(product.id, "app-store", "installs");
  await saveDays(product.id, "app-store", "installs", installs);
  await save(product, "apple", data);
});

export const connectCloudflare = (product: Product, token: string, account: string) => connecting(async () => {
  const key = { token: token.trim(), account: account.trim().toLowerCase() };
  if (!/^[\w-]{20,200}$/.test(key.token) || !/^[0-9a-f]{32}$/.test(key.account)) throw new UserError("Check the token and the account ID. The account ID is 32 letters and numbers.");
  const deploy = await cloudflareDeploy(key, (await placeOf(product)).worker);
  await writeKey(product.id, "cloudflare", key);
  await save(product, "cloudflare", deploy);
});

/** Reads whatever is due for the modules that are on. One source failing never stops the others. Quick reads come first, so the screen fills in early. */
export async function refreshSearch(product: Product, part: "quick" | "slow"): Promise<{ changed: boolean; failed: string[] }> {
  if (!isOn(product, "website", "mobile")) return { changed: false, failed: [] };
  const place = await placeOf(product);
  const { id } = product;
  const [website, mobile] = [isOn(product, "website"), isOn(product, "mobile")];
  const site = website ? product.siteUrl : null;
  const quick = [
    async () => site !== null && refreshPart<SiteStatus>(product, "status", freshFor.siteUp, () => readStatus(site)),
    async () => website && place.siteRepo !== null && refreshPart<Deploy>(product, "deploy", freshFor.deploys, async () => ({ at: await lastDeploy(place.siteRepo!) })),
    async () => website && (await readSaved(id, "cloudflare")) !== null && refreshPart<Deploy>(product, "cloudflare", freshFor.deploys, async () => cloudflareDeploy(await readKey<CloudflareKey>(id, "cloudflare"), place.worker)),
    async () => mobile && place.bundleId !== null && refreshPart<Listing>(product, "listing", freshFor.search, async () => {
      const listing = await readListing(place.bundleId!);
      if (listing?.rating) await saveDays(id, "app-store", "rating", [{ day: dayKey(Date.now()), value: listing.rating }]);
      return listing ?? { appId: "", name: "", rating: null, ratings: 0, url: "" }; // Saved too, so a missing app isn't asked for on every visit.
    }),
  ];
  const slow = [
    async () => site !== null && (await readSaved<SiteStatus>(id, "status"))?.data.up === true && refreshPart<SitePages>(product, "pages", freshFor.search, () => readSitePages(site)),
    async () => (await readSaved(id, "google")) !== null && refreshPart<GoogleData>(product, "google", freshFor.search, async (before, current) => {
      const read = await pullGoogle(product, await readKey<GoogleKey>(id, "google"), before);
      if (await current()) await read.store();
      return read.data;
    }),
    async () => mobile && (await readSaved(id, "apple")) !== null && refreshPart<AppleData>(product, "apple", freshFor.search, async () => {
      const read = await pullApple(product, await readKey<AppleKey>(id, "apple"), false);
      await saveDays(id, "app-store", "installs", read.installs);
      return read.data;
    }),
    async () => mobile && refreshStorePages(product),
  ];
  const results = await Promise.allSettled((part === "quick" ? quick : slow).map((read) => read()));
  const errors = results.flatMap((r) => (r.status === "rejected" ? [r.reason as unknown] : []));
  for (const error of errors.filter((e) => !isUserError(e))) console.error(error);
  return { changed: results.some((r) => r.status === "fulfilled" && r.value), failed: errors.map((e) => (isUserError(e) ? e.message : "Something went wrong.")) };
}

/** Which keys a product has, for Settings. */
export async function searchSources(productId: string) {
  const [google, apple, cloudflare] = await Promise.all(["google", "apple", "cloudflare"].map((source) => readSaved<Partial<GoogleData & Deploy>>(productId, source)));
  const [signInProblem, bucket] = await Promise.all([readNote(productId), readBucket(productId)]);
  const plain = (saved: typeof google) => saved && { state: saved.state, problem: saved.problem };
  // The address or folder changed, and nothing has read the new one yet.
  const again = (saved: typeof google) => saved?.fetchedAt === 0 && saved.state === "connected";
  return { signInProblem, bucket, reading: again(google) || again(cloudflare), google: google && { ...plain(google)!, property: google.data.property ?? null, play: google.data.play === true, reading: again(google) }, apple: plain(apple), cloudflare: cloudflare && { ...plain(cloudflare)!, deployed: typeof cloudflare.data.at === "number" } };
}

const dataOf = async <T>(productId: string, part: string) => (await readSaved<T>(productId, part))?.data ?? null;

async function savedParts(id: string) {
  const [status, deploy, cloudflare, listing, site, google, apple, claims, place, storePages] = await Promise.all([
    dataOf<SiteStatus>(id, "status"), dataOf<Deploy>(id, "deploy"), dataOf<Deploy>(id, "cloudflare"), dataOf<Listing>(id, "listing"), dataOf<SitePages>(id, "pages"),
    dataOf<GoogleData>(id, "google"), dataOf<AppleData>(id, "apple"), dataOf<ClaimCheck>(id, "claims"), dataOf<Place>(id, "place"), dataOf<StorePagesData>(id, "store-pages"),
  ]);
  const deploys = [deploy?.at, cloudflare?.at].filter((at) => typeof at === "number");
  return { status, listing: listing?.appId ? listing : null, site, google, apple, claims, place, storePages, deployedAt: deploys.length ? Math.max(...deploys) : null };
}

async function savedDays(id: string) {
  const [clicks, appStore, play, ratings] = await Promise.all([listDays(id, "google", "clicks"), listDays(id, "app-store", "installs"), listDays(id, "google-play", "installs"), listDays(id, "app-store", "rating")]);
  return { clicks, appStore, play, ratings };
}

/** Everything the screen shows, from our own database. A module that is off adds nothing to it. Calls nobody. */
export async function searchActivity(product: Product, now = Date.now()) {
  const [saved, days, done] = await Promise.all([savedParts(product.id), savedDays(product.id), doneFixes(product.id, now)]);
  const parts = { ...saved, ...(!isOn(product, "website") && { status: null, site: null, claims: null, deployedAt: null }), ...(!isOn(product, "mobile") && { listing: null, apple: null, storePages: null }) };
  const { status, site, claims, google, apple } = parts;
  const siteName = product.siteUrl && host(product.siteUrl);
  return { now, ...parts, days, fixes: rankFixes({ status, site, claims, siteName, pages: isOn(product, "website") ? google?.pages ?? [] : [], keywords: apple?.keywords ?? [] }, done) };
}
export type SearchActivity = Awaited<ReturnType<typeof searchActivity>>;

async function about(product: Product) {
  const data = await searchActivity(product);
  return { data, about: { product, place: data.place, site: data.site, apple: data.apple } };
}

export async function openDraft(product: Product, id: string) {
  const { data, about: facts } = await about(product);
  const fix = data.fixes.find((f) => f.id === id);
  if (!fix) throw new UserError("This fix isn't needed anymore. Reload the screen.");
  return draftFor(fix, facts);
}

export const compareLlms = async (product: Product) => checkClaims((await about(product)).about);
