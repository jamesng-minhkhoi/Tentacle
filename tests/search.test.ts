import { afterAll, beforeEach, expect, mock, test } from "bun:test";
import { generateKeyPairSync, verify } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { addStores, clickStat, installStat, lastDays, ratingStat, siteChecks, siteStat } from "@/features/search/summary";
import { addDays, daysBetween } from "@/lib/search";
import type { Product } from "@/lib/types";
import { rankFixes, repeated } from "@/server/search/rank";
import { blockedBots, letIn, parsePage } from "@/server/search/read-page";
import { startFakeSearch } from "./fake-search";

mock.module("server-only", () => ({}));
const data = mkdtempSync(join(tmpdir(), "tentacle-search-"));
const work = realpathSync(mkdtempSync(join(homedir(), ".tentacle-test-")));
const saved = { dir: process.env.TENTACLE_DATA_DIR, fake: process.env.TENTACLE_FAKE_SEARCH_URL, claude: process.env.TENTACLE_CLAUDE_BIN };
process.env.TENTACLE_DATA_DIR = data;
const fake = startFakeSearch();
const { installsPerDay, pickProperty } = await import("@/server/search/google");
const { parseBucket, parseGoogleClient } = await import("@/server/search/google-sign-in");
const { appleToken, parseAppleKey, unitsIn } = await import("@/server/search/apple");
const search = await import("@/server/search");
const { swapText } = await import("@/server/search/folder");
const { withoutLine } = await import("@/server/search/drafts");
const { saveProduct } = await import("@/server/db/products");

const app = join(work, "app");
const web = join(work, "web");
let count = 0;
async function product(): Promise<Product> {
  const p: Product = { id: `p${++count}`, slug: `p${count}`, name: "Sample", folderPath: app, siteUrl: "https://www.example.com", repoUrl: null, modules: ["posts", "website", "mobile", "development", "revenue"], iconAssetId: null, createdAt: 1 };
  await saveProduct(p);
  return p;
}
const llms = "# Sample app\n\n## Key features\n\n- Shared notes\n- Reminders by text message\n";
beforeEach(() => {
  fake.state.trouble = "none"; fake.state.asked = [];
  process.env.TENTACLE_FAKE_SEARCH_URL = fake.url;
  mkdirSync(join(web, "public"), { recursive: true }); mkdirSync(join(web, "content"), { recursive: true }); mkdirSync(app, { recursive: true });
  writeFileSync(join(app, "app.json"), JSON.stringify({ expo: { ios: { bundleIdentifier: "com.example.app" }, android: { package: "com.example.app" } } }));
  writeFileSync(join(app, "README.md"), `# Sample\n\n${"Notes you can share. There are no reminders. ".repeat(20)}`);
  writeFileSync(join(web, "public/robots.txt"), "User-agent: *\nAllow: /\nSitemap: https://www.example.com/sitemap.xml\n");
  writeFileSync(join(web, "public/llms.txt"), llms);
  writeFileSync(join(web, "content/take-notes.mdx"), '---\ntitle: "How to take notes"\n---\n\nWhat makes a good note?\n');
});
afterAll(() => {
  fake.stop();
  for (const dir of [data, work]) rmSync(dir, { recursive: true, force: true });
  for (const [name, value] of [["TENTACLE_DATA_DIR", saved.dir], ["TENTACLE_FAKE_SEARCH_URL", saved.fake], ["TENTACLE_CLAUDE_BIN", saved.claude]] as const) { if (value === undefined) delete process.env[name]; else process.env[name] = value; }
});

const client = { client: "123-abc.apps.googleusercontent.com", secret: "made-up-secret-1" };
/** Follows Google's page back to Tentacle, like the owner's browser does. */
async function signIn(p: Product, bucket: string | null = null) {
  await search.saveGoogleClient(client.client, client.secret);
  const page = await fetch(await search.startGoogle(p, bucket, "3000"), { redirect: "manual" });
  const back = new URL(page.headers.get("location")!);
  await search.answerGoogle(back.searchParams.get("state")!, back.searchParams.get("code"));
  return back;
}

/** Stands in for Claude: answers every question with the same JSON. */
function claudeSays(answer: object) {
  const file = join(data, "claude");
  writeFileSync(file, `#!/bin/sh\ncat > /dev/null\ncat <<'END'\n${JSON.stringify({ structured_output: answer })}\nEND\n`, { mode: 0o755 });
  process.env.TENTACLE_CLAUDE_BIN = file;
}

test("keys are read from pasted files and sign what Google and Apple expect", () => {
  expect(parseGoogleClient(` ${client.client} `, client.secret)).toEqual(client);
  expect(parseGoogleClient("nope", client.secret)).toBeNull();
  expect(parseBucket("gs://pubsite_prod_rev_1/stats")).toBe("pubsite_prod_rev_1");
  expect(parseBucket("not a bucket")).toBeUndefined();
  const ec = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const p8 = ec.privateKey.export({ type: "pkcs8", format: "pem" }).toString().replaceAll("\n", "");
  const apple = parseAppleKey({ issuer: "57246542-96fe-1a63-e053-0824d011072a", keyId: "ABC123DEFG", vendor: "85012345", key: p8 })!;
  delete process.env.TENTACLE_FAKE_SEARCH_URL;
  const [ah, ac, as] = appleToken(apple, 1_000_000).split(".");
  expect(verify("sha256", Buffer.from(`${ah}.${ac}`), { key: ec.publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(as, "base64url"))).toBe(true);
  expect(parseAppleKey({ ...apple, vendor: "x" })).toBeNull();
});

test("reports are added up without updates, other apps or guesses", () => {
  const file = "Provider\tApple Identifier\tProduct Type Identifier\tUnits\nA\t42\t1F\t3\nA\t42\t7F\t90\nA\t42\t3F\t8\nA\t7\t1F\t5\n";
  expect(unitsIn(file, "42")).toBe(3);
  expect(() => unitsIn("Something else", "42")).toThrow();
  const csv = Buffer.from("\ufeffDate,Package Name,Country,Daily User Installs\n2026-12-01,a,US,3\n2026-12-01,a,VN,4\n2026-12-02,a,US,1\n", "utf16le");
  expect(installsPerDay(new Uint8Array(csv).buffer)).toEqual([{ day: "2026-12-01", value: 7 }, { day: "2026-12-02", value: 1 }]);
  expect(pickProperty(["https://other.com/", "https://www.example.com/", "sc-domain:example.com"], "https://example.com")).toBe("sc-domain:example.com");
  expect(pickProperty(["sc-domain:notexample.com"], "https://example.com")).toBeNull();
});

test("robots.txt: a group naming a crawler wins, and letting it in keeps private paths private", () => {
  expect(blockedBots("User-agent: *\nDisallow: /api/")).toEqual([]);
  expect(blockedBots("User-agent: *\nDisallow: /\n\nUser-agent: Googlebot\nAllow: /")).toEqual(["ChatGPT", "Claude", "Perplexity"]);
  const before = "User-agent: *\nDisallow: /api/\n\nUser-agent: GPTBot\nDisallow: /\n\nSitemap: https://a.b/s.xml\n";
  expect(blockedBots(before)).toEqual(["ChatGPT"]);
  const after = letIn(before, ["ChatGPT"]);
  expect(blockedBots(after)).toEqual([]);
  expect(after).toContain("Disallow: /api/\n\nUser-agent: *");
});

test("pages are read like a crawler that runs no JavaScript", () => {
  const long = "word ".repeat(60);
  expect(parsePage(`<h1>Can dogs eat apples?</h1><p>Yes, a slice or two with the seeds and core removed.</p><p>${long}</p>`)).toEqual({ title: "Can dogs eat apples?", readable: true, answersFirst: true });
  expect(parsePage(`<h1>Notes &amp; more</h1><p>Have you ever wondered what makes a good note?</p><p>${long}</p>`)).toMatchObject({ title: "Notes & more", answersFirst: false });
  expect(parsePage(`<div id=root></div><script>${long}</script>`).readable).toBe(false);
});

const range = (from: string, to: string, value: number) => daysBetween(from, to).map((day) => ({ day, value }));
test("numbers compare like with like, and never invent a zero", () => {
  const days = [...range("2026-10-01", "2026-11-22", 10), ...range("2026-11-23", "2026-12-20", 12)];
  expect(clickStat(true, days, 28)).toMatchObject({ value: "336", note: "+20% vs the 28 days before", tone: "up" });
  expect(clickStat(true, days, 90).note).toBe("Since Oct 1");
  expect(clickStat(false, [], 28)).toMatchObject({ value: null, note: "Not connected" });
  expect(clickStat(true, [], 28).value).toBeNull();
  expect(lastDays(days, 7).days.length).toBe(7);
  expect(addStores([range("2026-12-01", "2026-12-20", 1), range("2026-12-05", "2026-12-15", 2)])).toEqual(range("2026-12-05", "2026-12-15", 3));
  expect(installStat(true, [[], []], 28).value).toBeNull();
  expect(ratingStat({ name: "", url: "", rating: null, ratings: 0 }, [], null, 0, 28)).toMatchObject({ value: null, note: "No ratings yet" });
  expect(ratingStat({ name: "", url: "", rating: 5, ratings: 1 }, [], null, 0, 28).note).toBe("1 rating in the US");
  expect(siteStat("https://a.b", { up: false, status: 402, checkedAt: 0 }, null)).toMatchObject({ value: "Down", note: "Answers 402, hosting asks for payment" });
  expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
});

test("fixes come with a reason, most to gain first, and stay away once done", () => {
  const page = "https://www.example.com/a";
  const found = { status: { up: false, status: 500, checkedAt: 0 }, site: null, claims: null, siteName: "example.com", keywords: [{ locale: "en-GB", name: "Pet Care", subtitle: "", keywords: "pet,care,dog" }],
    pages: [{ page, query: "notes", clicks: 10, impressions: 4000, position: 3 }, { page, query: "far", clicks: 0, impressions: 900, position: 12 }, { page, query: "rare", clicks: 0, impressions: 5, position: 12 }] };
  expect(rankFixes(found, {}).map((f) => f.kind)).toEqual(["site-down", "title", "answer", "keywords"]);
  expect(rankFixes(found, { "site-down": 1 })[0].kind).toBe("title");
  expect(rankFixes(found, {})[3]).toMatchObject({ title: "Swap 2 repeated words in the British English keywords", reason: "App Store · 8 of 100 characters repeat the name" });
  expect(repeated({ locale: "", name: "Pet Care", subtitle: "", keywords: "pet food,care" })).toEqual(["care"]);
});

test("connecting reads everything, saves it by day, and only new days are asked for later", async () => {
  const p = await product();
  await search.refreshSearch(p, "quick");
  await signIn(p);
  await search.connectApple(p, { issuer: "", keyId: "", vendor: "1", key: "" });
  await search.refreshSearch(p, "slow");
  const now = await search.searchActivity(p);
  expect(now.status?.up).toBe(true);
  expect(now.listing).toMatchObject({ rating: 4.7, ratings: 86 });
  expect(now.days.clicks.length).toBeGreaterThan(170);
  expect(now.days.clicks.some((d) => d.value === 0)).toBe(true);
  expect(now.days.appStore.every((d) => d.value >= 2 && d.value <= 4)).toBe(true);
  expect(now.place?.siteFolder).toBe(web);
  expect(siteChecks(now.site!).map((c) => c.state)).toEqual(["good", "bad", "bad"]);
  expect(now.fixes.map((f) => f.kind)).toEqual(["title", "keywords", "answer"]);
  const before = fake.state.asked.length;
  for (const part of ["quick", "slow", "quick", "slow"] as const) expect(await search.refreshSearch(p, part)).toEqual({ changed: false, failed: [] });
  expect(fake.state.asked.length).toBe(before);
  // The only requests that are not plain reads are signing in, and asking Search Console for a report.
  expect(fake.state.asked.filter((a) => a.method !== "GET").every((a) => /oauth2|searchAnalytics\/query$/.test(a.url))).toBe(true);
});

test("a key that fails changes nothing, and a down site is said to be down", async () => {
  const p = await product();
  fake.state.trouble = "no-site-access";
  await signIn(p);
  expect((await search.searchSources(p.id)).signInProblem).toContain("Sign in with the account that owns it");
  fake.state.trouble = "unauthorized";
  expect(search.connectApple(p, { issuer: "", keyId: "", vendor: "1", key: "" })).rejects.toThrow("didn't accept");
  expect((await search.searchSources(p.id)).google).toBeNull();
  fake.state.trouble = "site-down";
  await search.refreshSearch(p, "quick");
  await search.refreshSearch(p, "slow");
  const { status, site, fixes } = await search.searchActivity(p);
  expect(status).toMatchObject({ up: false, status: 402 });
  expect(site).toBeNull();
  expect(fixes[0]).toMatchObject({ kind: "site-down", reason: "Website · answers 402, hosting asks for payment" });
});

test("signing in with Google only asks to view, works once, and keeps what worked before", async () => {
  const p = await product();
  await search.saveGoogleClient(client.client, client.secret);
  const asked = new URL(await search.startGoogle(p, null, "3000")).searchParams;
  expect(asked.get("scope")).toBe("https://www.googleapis.com/auth/webmasters.readonly");
  expect(asked.get("redirect_uri")).toBe("http://127.0.0.1:3000/google/callback");
  const google = async () => (await search.searchSources(p.id)).google;
  await search.answerGoogle(`${p.id}.guessed`, "code"); // Someone else's answer is ignored.
  expect(await google()).toBeNull();
  for (const [trouble, says] of [["google-declined", "before allowing"], ["google-partly", "every box"]] as const) {
    fake.state.trouble = trouble;
    await signIn(p);
    expect(await google()).toBeNull();
    expect((await search.searchSources(p.id)).signInProblem).toContain(says);
  }
  fake.state.trouble = "none";
  const used = await signIn(p); // The stored client is enough the next time.
  expect(await google()).toMatchObject({ state: "connected", property: "sc-domain:example.com" });
  expect((await search.searchSources(p.id)).signInProblem).toBeNull();
  const before = fake.state.asked.length;
  await search.answerGoogle(used.searchParams.get("state")!, used.searchParams.get("code"));
  expect(fake.state.asked.length).toBe(before);
  fake.state.trouble = "google-ended";
  await signIn(p);
  expect(await google()).toMatchObject({ state: "connected" });
  expect((await search.searchSources(p.id)).signInProblem).toContain("Sign in again");
});

test("Cloudflare connects before the site is deployed there, but not with a bad key", async () => {
  const p = await product();
  writeFileSync(join(web, "wrangler.jsonc"), '{ "name": "web" }');
  const connect = () => search.connectCloudflare(p, "t".repeat(30), "a".repeat(32));
  fake.state.trouble = "unauthorized";
  await expect(connect()).rejects.toThrow("didn't accept");
  expect((await search.searchSources(p.id)).cloudflare).toBeNull();
  fake.state.trouble = "no-worker";
  await connect();
  expect((await search.searchSources(p.id)).cloudflare).toMatchObject({ state: "connected", deployed: false });
  expect((await search.searchActivity(p)).deployedAt).toBeNull();
  fake.state.trouble = "none";
  await connect();
  expect((await search.searchSources(p.id)).cloudflare).toMatchObject({ deployed: true });
});

test("an approved draft changes one line in the site's folder, and Undo puts it back", async () => {
  const p = await product();
  await search.refreshSearch(p, "quick");
  await signIn(p);
  const file = join(web, "content/take-notes.mdx");
  const original = readFileSync(file, "utf8");
  const title = (await search.searchActivity(p)).fixes.find((f) => f.kind === "title")!;
  claudeSays({ before: 'title: "How to take notes"', after: 'title: "How to take notes you will read again"', why: "Says what you get." });
  const draft = await search.openDraft(p, title.id);
  expect(draft).toMatchObject({ file: "content/take-notes.mdx" });
  expect(readFileSync(file, "utf8")).toBe(original);
  expect(await search.applyDraft(p.id, title.id, draft.after)).toEqual({ folder: "web" });
  expect(readFileSync(file, "utf8")).toContain("read again");
  expect((await search.searchActivity(p)).fixes.some((f) => f.id === title.id)).toBe(false);
  await search.undoDraft(p.id, title.id);
  expect(readFileSync(file, "utf8")).toBe(original);
  writeFileSync(file, "someone else's version");
  expect(search.applyDraft(p.id, title.id, draft.after)).rejects.toThrow("changed since");
  expect(swapText(web, "../app/README.md", "Notes", "x")).rejects.toThrow("outside");
});

test("llms.txt findings must quote the file, and taking a line out can be undone", async () => {
  const p = await product();
  await search.refreshSearch(p, "quick");
  claudeSays({ claims: [{ claim: "Text reminders", why: "README says there are none.", before: "- Reminders by text message", after: "" }, { claim: "Invented", why: "", before: "- Not in the file", after: "x" }] });
  expect(await search.compareLlms(p)).toBe(1);
  const fix = (await search.searchActivity(p)).fixes.find((f) => f.kind === "llms-claim")!;
  const draft = await search.openDraft(p, fix.id);
  await search.applyDraft(p.id, fix.id, draft.after);
  const file = join(web, "public/llms.txt");
  expect(existsSync(file) && readFileSync(file, "utf8")).toBe("# Sample app\n\n## Key features\n\n- Shared notes\n");
  await search.undoDraft(p.id, fix.id);
  expect(readFileSync(file, "utf8")).toBe(llms);
  expect(withoutLine("a\nb", { claim: "", why: "", before: "b", after: "" })).toMatchObject({ before: "a\nb", after: "a" });
});
