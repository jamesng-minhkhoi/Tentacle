import { afterAll, beforeEach, expect, mock, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { storePageSummary } from "@/features/search/summary";
import { compareStorePages, languagesToFetch, storePageUrl, storeShotId, storeShotThumb, storeTargetFor } from "@/lib/store-page";
import type { Product } from "@/lib/types";
import { localeMatches, parseStorePage } from "@/server/search/store-page-parse";

mock.module("server-only", () => ({}));
const dataDir = mkdtempSync(join(tmpdir(), "tentacle-store-page-"));
const savedEnv = { dir: process.env.TENTACLE_DATA_DIR, fake: process.env.TENTACLE_FAKE_SEARCH_URL };
process.env.TENTACLE_DATA_DIR = dataDir;

const { readStorePages } = await import("@/server/search/store-page");
const { saveProduct } = await import("@/server/db/products");
const search = await import("@/server/search");
const { save } = await import("@/server/search/saved");

/** Tiny fixtures trimmed from real apps.apple.com HTML saved 2026-12-29. */
function fixture({ locale, name, description, shots }: { locale?: string; name?: string; description?: string; shots?: string[] }) {
  const meta = locale ? `<meta property="og:locale" content="${locale}">` : "";
  const ld = name || description ? `<script id=software-application type="application/ld+json">${JSON.stringify({ "@type": "SoftwareApplication", name, description })}</script>` : "";
  const media = shots ? [{
    data: {
      shelfMapping: {
        product_media_phone_: {
          items: shots.map((template) => ({ screenshot: { template } })),
        },
      },
    },
  }] : null;
  const data = media ? `<script type="application/json" id="serialized-server-data">${JSON.stringify(media)}</script>` : "";
  return `<!doctype html><html><head>${meta}${ld}</head><body>${data}</body></html>`;
}

const usShots = [
  "https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/ed/83/f4/ed83f425-dbb3-fb39-ff13-a9a97b064b91/Screen_1.png/{w}x{h}{c}.{f}",
  "https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/bd/de/bd/bddebdbd-4506-59c8-706a-531dba58344c/Screen_2.png/{w}x{h}{c}.{f}",
];
const viShots = [
  "https://is1-ssl.mzstatic.com/image/thumb/PurpleSource211/v4/34/58/9b/34589bfa-7c4c-70d0-140c-2fa59edea1d7/Screen_17.png/{w}x{h}{c}.{f}",
  "https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/d4/ba/6a/d4ba6ab6-2c3f-2f2a-90f5-03f285b3fc82/Screen_18.png/{w}x{h}{c}.{f}",
];

const pages: Record<string, string> = {
  "/us/app/id6745301343": fixture({ locale: "en_US", name: "PETIO: AI Pet Care & Health", description: "Petio: Your all-in-one Pet Health & Care Tracker.", shots: usShots }),
  "/vn/app/id6745301343": fixture({ locale: "en_GB", name: "Petio: Pet Care & Health", description: "Petio: Your all-in-one Pet Health & Care Tracker.", shots: usShots }),
  "/vn/app/id6745301343?l=vi": fixture({ locale: "vi", name: "PETIO: Chăm Sóc Thú Cưng AI", description: "Petio là ứng dụng quản lý sức khỏe thú cưng.", shots: viShots }),
  "/es/app/id6745301343?l=es": fixture({ locale: "es_ES", name: "PETIO: AI Pet Care & Health", description: "Petio: tu compañero todo en uno para la salud.", shots: usShots }),
  "/fr/app/id6745301343?l=fr": fixture({ locale: "fr_FR", name: "PETIO: AI Pet Care & Health", description: "Petio : votre compagnon tout-en-un pour la santé.", shots: usShots }),
  "/jp/app/id6745301343?l=ja": fixture({ locale: "ja", name: "Petio: 犬猫の健康管理", description: "Petioは、犬や猫との毎日のアプリです。", shots: usShots }),
  "/cn/app/id6745301343?l=zh-Hans": fixture({ locale: "zh_Hans_CN", name: "PETIO: AI Pet Care & Health", description: "Petio：专为忙碌的猫狗家长打造的宠物助手。", shots: usShots }),
};

let mode: "ok" | "vn-english-fallback" | "us-down" | "ja-down" | "all-down" | "bad-redirect" | "redirect-ok" = "ok";
let asked: string[] = [];

const htmlResponse = (html: string) => new Response(html, { headers: { "Content-Type": "text/html" } });

function answerFakeStore(key: string): Response {
  if (mode === "all-down") return new Response("down", { status: 503 });
  if (mode === "us-down" && key.startsWith("/us/")) return new Response("down", { status: 404 });
  if (mode === "ja-down" && key.startsWith("/jp/")) return new Response("down", { status: 500 });
  if (mode === "bad-redirect" && key.startsWith("/jp/")) return Response.redirect("https://evil.example/store", 302);
  if (mode === "redirect-ok" && key === "/us/app/id6745301343") return Response.redirect("https://apps.apple.com/us/app/petio/id6745301343", 301);
  if (mode === "redirect-ok" && key === "/us/app/petio/id6745301343") return htmlResponse(pages["/us/app/id6745301343"]);
  if (mode === "vn-english-fallback" && key.startsWith("/vn/")) return htmlResponse(pages["/vn/app/id6745301343"]);
  const html = pages[key];
  return html ? htmlResponse(html) : new Response("missing", { status: 404 });
}

const server = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  fetch(request) {
    const outer = new URL(request.url);
    const [, host = "", ...rest] = outer.pathname.split("/");
    const key = `/${rest.join("/")}${outer.search}`;
    asked.push(`${host}${key}`);
    return answerFakeStore(key);
  },
});

beforeEach(() => {
  mode = "ok";
  asked = [];
  process.env.TENTACLE_FAKE_SEARCH_URL = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
  rmSync(dataDir, { recursive: true, force: true });
  if (savedEnv.dir === undefined) delete process.env.TENTACLE_DATA_DIR;
  else process.env.TENTACLE_DATA_DIR = savedEnv.dir;
  if (savedEnv.fake === undefined) delete process.env.TENTACLE_FAKE_SEARCH_URL;
  else process.env.TENTACLE_FAKE_SEARCH_URL = savedEnv.fake;
});

test("screenshot IDs match across sizes and formats, and reject untrusted hosts", () => {
  const fromLookup = "https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/ed/83/f4/ed83f425-dbb3-fb39-ff13-a9a97b064b91/Screen_1.png/320x480bb.jpg";
  const fromHtml = "https://is1-ssl.mzstatic.com/image/thumb/PurpleSource221/v4/ed/83/f4/ed83f425-dbb3-fb39-ff13-a9a97b064b91/Screen_1.png/300x650bb.webp";
  const fromTemplate = storeShotThumb(usShots[0])!;
  expect(storeShotId(fromLookup)).toBe("ed83f425-dbb3-fb39-ff13-a9a97b064b91");
  expect(storeShotId(fromHtml)).toBe(storeShotId(fromLookup));
  expect(storeShotId(fromTemplate)).toBe(storeShotId(fromLookup));
  expect(storeShotId(viShots[0].replace("{w}x{h}{c}.{f}", "230x499bb.webp"))).toBe("34589bfa-7c4c-70d0-140c-2fa59edea1d7");
  expect(storeShotThumb("javascript:alert(1)")).toBeNull();
  expect(storeShotThumb("https://evil.example/a/b/c.png")).toBeNull();
  expect(storeShotId("http://is1-ssl.mzstatic.com/image/thumb/a.png/300x650bb.webp")).toBeNull();
});

test("store URLs ask for ?l=vi on Vietnam and support arbitrary BCP 47 codes", () => {
  expect(storePageUrl("6745301343", "en")).toBe("https://apps.apple.com/us/app/id6745301343");
  expect(storePageUrl("6745301343", "vi")).toBe("https://apps.apple.com/vn/app/id6745301343?l=vi");
  expect(storePageUrl("6745301343", "zh-Hans")).toBe("https://apps.apple.com/cn/app/id6745301343?l=zh-Hans");
  expect(storeTargetFor("pt-BR")).toEqual({ country: "br", queryLang: "pt-BR" });
  expect(languagesToFetch(["vi", "ja"])).toEqual(["en", "vi", "ja"]);
  expect(localeMatches("vi", "vi")).toBe(true);
  expect(localeMatches("en_GB", "vi")).toBe(false);
  expect(localeMatches("zh_Hans_CN", "zh-Hant")).toBe(false);
  expect(localeMatches("zh_Hans_CN", "zh-Hans")).toBe(true);
});

test("parser ignores untrusted screenshot URLs and rejects English fallbacks for other languages", () => {
  const vnEnglish = parseStorePage(pages["/vn/app/id6745301343"], "vi", storeTargetFor("vi"), "https://apps.apple.com/vn/app/id6745301343?l=vi");
  expect(vnEnglish.ok).toBe(false);
  expect(vnEnglish.problem).toContain("English page");

  const hostile = fixture({
    locale: "vi",
    name: "Safe name",
    description: "Safe desc",
    shots: ["https://evil.example/tracker.png", "javascript:alert(1)", viShots[0]],
  });
  const parsed = parseStorePage(hostile, "vi", storeTargetFor("vi"), "https://apps.apple.com/vn/app/id6745301343?l=vi");
  expect(parsed.ok).toBe(true);
  expect(parsed.screenshots).toHaveLength(1);
  expect(parsed.screenshots[0].id).toBe("34589bfa-7c4c-70d0-140c-2fa59edea1d7");
});

test("compares real saved-shape store pages against English accurately", async () => {
  const langs = ["en", "vi", "es", "fr", "ja", "zh-Hans"];
  const saved = await readStorePages("6745301343", langs, null);
  expect(asked).toContain("apps.apple.com/vn/app/id6745301343?l=vi");

  const rows = compareStorePages(langs, saved);
  const byLang = Object.fromEntries(rows.map((r) => [r.language, r]));
  expect(byLang.en).toMatchObject({ nameState: "base", descriptionState: "base", screenshotsState: "base" });
  expect(byLang.vi).toMatchObject({ nameState: "translated", descriptionState: "translated", screenshotsState: "own" });
  expect(byLang.es).toMatchObject({ nameState: "english", descriptionState: "translated", screenshotsState: "english" });
  expect(byLang.fr).toMatchObject({ nameState: "english", descriptionState: "translated", screenshotsState: "english" });
  expect(byLang.ja).toMatchObject({ nameState: "translated", descriptionState: "translated", screenshotsState: "english" });
  expect(byLang["zh-Hans"]).toMatchObject({ nameState: "english", descriptionState: "translated", screenshotsState: "english" });
  expect(storePageSummary(rows)).toContain("Name still in English: Spanish, French");
  expect(storePageSummary(rows)).toContain("Screenshots still in English: Spanish, French, Japanese");
});

test("if English cannot be read, every language is Not known and never Translated", async () => {
  mode = "us-down";
  const saved = await readStorePages("6745301343", ["en", "vi", "ja"], null);
  const rows = compareStorePages(["en", "vi", "ja"], saved);
  for (const row of rows) {
    expect(row.nameState).toBe("unknown");
    expect(row.descriptionState).toBe("unknown");
    expect(row.screenshotsState).toBe("unknown");
  }
  expect(storePageSummary(rows)).toContain("Couldn't read the English store page");
});

test("failed reads keep previous good entries and block cross-host redirects", async () => {
  const before = await readStorePages("6745301343", ["en", "ja"], null);
  mode = "ja-down";
  const partial = await readStorePages("6745301343", ["en", "ja"], before);
  expect(partial.pages.find((p) => p.language === "ja")?.ok).toBe(true);

  mode = "all-down";
  await expect(readStorePages("6745301343", ["en", "ja"], before)).rejects.toThrow("App Store");

  mode = "bad-redirect";
  const blocked = await readStorePages("6745301343", ["en", "ja"], null);
  expect(blocked.pages.find((p) => p.language === "ja")?.ok).toBe(false);

  mode = "redirect-ok";
  const redirected = await readStorePages("6745301343", ["en"], null);
  expect(redirected.pages[0].ok).toBe(true);
});

test("refreshSearch reads store pages via readIfDue once a day and re-reads when languages change", async () => {
  const p = {
    id: "sp1", slug: "sp1", name: "Petio", folderPath: dataDir, siteUrl: null, repoUrl: null,
    modules: ["mobile"], icon: null, createdAt: 1, languages: ["en", "vi"],
  } as Product;
  await saveProduct(p);
  await save(p, "listing", { appId: "6745301343", name: "PETIO", rating: 5, ratings: 1, url: "https://apps.apple.com/us/app/id6745301343" });

  expect((await search.refreshSearch(p, "slow")).changed).toBe(true);
  const firstCount = asked.length;
  expect(firstCount).toBe(2);
  expect((await search.refreshSearch(p, "slow")).changed).toBe(false);
  expect(asked.length).toBe(firstCount);

  const activity = await search.searchActivity(p);
  expect(activity.storePages?.pages.map((page) => page.language)).toEqual(["en", "vi"]);

  const expanded = { ...p, languages: ["en", "vi", "ja"] } as Product;
  expect((await search.refreshSearch(expanded, "slow")).changed).toBe(true);
  expect(asked.some((url) => url.includes("/jp/app/id6745301343?l=ja"))).toBe(true);
});

test("a set that mixes new and English screenshots never counts as done", () => {
  const entry = (language: string, ids: string[]) => ({ language, country: "us", locale: language, name: language, description: language, url: "", ok: true, problem: null, screenshots: ids.map((id) => ({ id, url: `https://is1-ssl.mzstatic.com/${id}` })) });
  const rows = compareStorePages(["en", "fr"], { appId: "1", pages: [entry("en", ["a", "b"]), entry("fr", ["a", "c"])] });
  expect(rows.find((r) => r.language === "fr")?.screenshotsState).toBe("some-english");
  expect(storePageSummary(rows)).toContain("Some screenshots still in English: French.");
});
