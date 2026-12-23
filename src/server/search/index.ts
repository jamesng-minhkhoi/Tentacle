import "server-only";
import { host, type AppleData, type ClaimCheck, type GoogleData, type SitePages, type SiteStatus, type StoreListing } from "@/lib/search";
import { dayKey } from "@/lib/days";
import type { Product } from "@/lib/types";
import { isUserError, UserError } from "../action";
import { getProduct } from "../db/products";
import { freshFor } from "../freshness";
import { lastDeploy } from "../github";
import { parseAppleKey, readApple, readListing, type AppleKey } from "./apple";
import { applyDraft, checkClaims, doneFixes, draftFor, markFix, undoDraft } from "./drafts";
import { findPlace, type Place } from "./folder";
import { readGoogle } from "./google";
import { beginSignIn, finishSignIn, parseGoogleClient, productIdIn, readNote, takeWaiting, writeNote, type GoogleKey } from "./google-sign-in";
import { askJson, searchStandIn, SourceError } from "./http";
import { rankFixes } from "./rank";
import { clearDays, lastDay, listDays, readKey, readSaved, refreshPart, save, saveDays, writeKey } from "./saved";
import { readSitePages, readStatus } from "./site";

export { applyDraft, markFix, undoDraft };
export type { SourceState } from "./saved";
type Listing = StoreListing & { appId: string };
type Deploy = { at: number | null };
type CloudflareKey = { token: string; account: string };

const placeOf = async (product: Product) => {
  await refreshPart<Place>(product.id, "place", freshFor.deploys, () => findPlace(product));
  return (await readSaved<Place>(product.id, "place"))!.data;
};

async function pullGoogle(product: Product, key: GoogleKey, before: GoogleData | null) {
  const { playApp } = await placeOf(product);
  const read = await readGoogle(key, { site: product.siteUrl, playApp, lastClick: before ? await lastDay(product.id, "google", "clicks") : null, before });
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

/** The first step. Empty boxes mean: use the client that is already stored. */
export const startGoogle = (product: Product, input: { client: string; secret: string; bucket: string } | null, port: string) => connecting(async () => {
  const client = input && parseGoogleClient(input.client, input.secret, input.bucket);
  if (input && !client) throw new UserError("Check the client ID and secret. The ID ends in .apps.googleusercontent.com, and the bucket name starts with pubsite.");
  return beginSignIn(product, client, port);
});

/** The second step, when Google sends the owner back. A sign-in that can't read the numbers changes nothing. */
export async function answerGoogle(state: string, code: string | null) {
  const product = await getProduct(productIdIn(state));
  if (!product) return;
  try {
    const waiting = await takeWaiting(product, state);
    if (!waiting) return;
    if (!code) throw new SourceError("permission", "You left Google's page before allowing it. Sign in again when you're ready.");
    const key = await finishSignIn(waiting, code);
    const read = await pullGoogle(product, key, null);
    await writeKey(product.id, "google", key);
    await read.store();
    await save(product.id, "google", read.data);
  } catch (error) {
    if (!(error instanceof SourceError)) console.error(error);
    await writeNote(product.id, error instanceof SourceError ? error.message : "Something went wrong. Sign in again.");
  }
}

export const connectApple = (product: Product, input: { issuer: string; keyId: string; vendor: string; key: string }) => connecting(async () => {
  const key = searchStandIn() ? { ...input } : parseAppleKey(input);
  if (!key) throw new UserError("One of these doesn't look right. Check the issuer ID, key ID and vendor number, and paste everything in the .p8 file.");
  const { data, installs } = await pullApple(product, key, true);
  await writeKey(product.id, "apple", key);
  await clearDays(product.id, "app-store", "installs");
  await saveDays(product.id, "app-store", "installs", installs);
  await save(product.id, "apple", data);
});

export const connectCloudflare = (product: Product, token: string, account: string) => connecting(async () => {
  const key = { token: token.trim(), account: account.trim().toLowerCase() };
  if (!/^[\w-]{20,200}$/.test(key.token) || !/^[0-9a-f]{32}$/.test(key.account)) throw new UserError("Check the token and the account ID. The account ID is 32 letters and numbers.");
  const deploy = await cloudflareDeploy(key, (await placeOf(product)).worker);
  await writeKey(product.id, "cloudflare", key);
  await save(product.id, "cloudflare", deploy);
});

/** Reads whatever is due. One source failing never stops the others. Quick reads come first, so the screen fills in early. */
export async function refreshSearch(product: Product, part: "quick" | "slow"): Promise<{ changed: boolean; failed: string[] }> {
  const place = await placeOf(product);
  const { id, siteUrl: site } = product;
  const quick = [
    async () => site !== null && refreshPart<SiteStatus>(id, "status", freshFor.siteUp, () => readStatus(site)),
    async () => place.siteRepo !== null && refreshPart<Deploy>(id, "deploy", freshFor.deploys, async () => ({ at: await lastDeploy(place.siteRepo!) })),
    async () => (await readSaved(id, "cloudflare")) !== null && refreshPart<Deploy>(id, "cloudflare", freshFor.deploys, async () => cloudflareDeploy(await readKey<CloudflareKey>(product, "cloudflare"), place.worker)),
    async () => place.bundleId !== null && refreshPart<Listing>(id, "listing", freshFor.search, async () => {
      const listing = await readListing(place.bundleId!);
      if (listing?.rating) await saveDays(id, "app-store", "rating", [{ day: dayKey(Date.now()), value: listing.rating }]);
      return listing ?? { appId: "", name: "", rating: null, ratings: 0, url: "" }; // Saved too, so a missing app isn't asked for on every visit.
    }),
  ];
  const slow = [
    async () => site !== null && (await readSaved<SiteStatus>(id, "status"))?.data.up === true && refreshPart<SitePages>(id, "pages", freshFor.search, () => readSitePages(site)),
    async () => (await readSaved(id, "google")) !== null && refreshPart<GoogleData>(id, "google", freshFor.search, async (before) => {
      const read = await pullGoogle(product, await readKey<GoogleKey>(product, "google"), before);
      await read.store();
      return read.data;
    }),
    async () => (await readSaved(id, "apple")) !== null && refreshPart<AppleData>(id, "apple", freshFor.search, async () => {
      const read = await pullApple(product, await readKey<AppleKey>(product, "apple"), false);
      await saveDays(id, "app-store", "installs", read.installs);
      return read.data;
    }),
  ];
  const results = await Promise.allSettled((part === "quick" ? quick : slow).map((read) => read()));
  const errors = results.flatMap((r) => (r.status === "rejected" ? [r.reason as unknown] : []));
  for (const error of errors.filter((e) => !isUserError(e))) console.error(error);
  return { changed: results.some((r) => r.status === "fulfilled" && r.value), failed: errors.map((e) => (isUserError(e) ? e.message : "Something went wrong.")) };
}

/** Which keys a product has, for Settings. */
export async function searchSources(productId: string) {
  const [google, apple, cloudflare] = await Promise.all(["google", "apple", "cloudflare"].map((source) => readSaved<Partial<GoogleData & Deploy>>(productId, source)));
  const signIn = await readNote(productId);
  const plain = (saved: typeof google) => saved && { state: saved.state, problem: saved.problem };
  return { signIn, google: google && { ...plain(google)!, property: google.data.property ?? null }, apple: plain(apple), cloudflare: cloudflare && { ...plain(cloudflare)!, deployed: typeof cloudflare.data.at === "number" } };
}

const dataOf = async <T>(productId: string, part: string) => (await readSaved<T>(productId, part))?.data ?? null;

async function savedParts(id: string) {
  const [status, deploy, cloudflare, listing, site, google, apple, claims, place] = await Promise.all([
    dataOf<SiteStatus>(id, "status"), dataOf<Deploy>(id, "deploy"), dataOf<Deploy>(id, "cloudflare"), dataOf<Listing>(id, "listing"), dataOf<SitePages>(id, "pages"),
    dataOf<GoogleData>(id, "google"), dataOf<AppleData>(id, "apple"), dataOf<ClaimCheck>(id, "claims"), dataOf<Place>(id, "place"),
  ]);
  const deploys = [deploy?.at, cloudflare?.at].filter((at) => typeof at === "number");
  return { status, listing: listing?.appId ? listing : null, site, google, apple, claims, place, deployedAt: deploys.length ? Math.max(...deploys) : null };
}

async function savedDays(id: string) {
  const [clicks, appStore, play, ratings] = await Promise.all([listDays(id, "google", "clicks"), listDays(id, "app-store", "installs"), listDays(id, "google-play", "installs"), listDays(id, "app-store", "rating")]);
  return { clicks, appStore, play, ratings };
}

/** Everything the screen shows, from our own database. Calls nobody. */
export async function searchActivity(product: Product, now = Date.now()) {
  const [parts, days, done] = await Promise.all([savedParts(product.id), savedDays(product.id), doneFixes(product.id, now)]);
  const { status, site, claims, google, apple } = parts;
  const siteName = product.siteUrl && host(product.siteUrl);
  return { now, ...parts, days, fixes: rankFixes({ status, site, claims, siteName, pages: google?.pages ?? [], keywords: apple?.keywords ?? [] }, done) };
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
