import { describe, expect, test } from "bun:test";
import { assetCards, assetGroup, pickAssetVersion, swapMediaForLanguage, versionSummary } from "@/lib/asset-versions";
import { blanksIn, fillBlanks } from "@/lib/blanks";
import { partsFor } from "@/lib/composer";
import { activeLanguage, inLanguage, languageCode, languageLabel, languageName, languageOf, ownLanguageName, productLanguages, readerZone } from "@/lib/languages";
import { formatMemory } from "@/lib/memory-prompt";
import { comparePosts } from "@/lib/post-result";
import { checkPostingHours, dailyWindowSlots, dualTimeLabel, hoursLabel, inPostingHours, pickHoursRule } from "@/lib/posting-hours";
import { buildPrompt } from "@/lib/remix-prompt";
import { checkDirections, checkLines, checkLook } from "@/lib/remix-reply";
import { firstLineOf, namesProduct } from "@/lib/remix-rules";
import { starterFormats } from "@/lib/starter-formats";
import { appStoreId, campaignToken, tagStoreLink, tagStoreLinksInText } from "@/lib/store-link";
import type { Asset, MemoryItem, Post, RemixSession } from "@/lib/types";

const mem = (over: Partial<MemoryItem>): MemoryItem => ({
  id: over.id ?? Math.random().toString(), productId: "p", part: "rule", channel: "threads", text: "rule", evidence: "", createdAt: 1, ...over,
});
const asset = (over: Partial<Asset>): Asset => ({
  id: "a1", productId: "p", kind: "screenshot", name: "Home", file: "home.png", mime: "image/png", width: 100, height: 100, text: null, source: "", usedCount: 0, createdAt: 1, ...over,
});
const post = (over: Partial<Post>): Post => ({
  id: "p1", groupId: "g1", productId: "p", channelId: "c1", title: "t", caption: "c", media: [], more: [], joined: false,
  formatName: null, state: "published", bufferPostId: null, dueAt: null, sentAt: 1, error: null, url: null, metrics: {}, metricsAt: 1, createdAt: 1, ...over,
});

describe("languages", () => {
  test("validates codes, names, matching and zones", () => {
    expect(languageCode("pt-br")).toBe("pt-BR");
    expect(languageCode("not a code")).toBeNull();
    expect(languageName("vi")).toBe("Vietnamese");
    expect(ownLanguageName("vi")).toBe("Tiếng Việt");
    expect(languageLabel("en")).toBe("English");
    expect(inLanguage(["pt"], "pt-BR")).toBe(true);
    expect(inLanguage(["pt-BR"], "pt-PT")).toBe(false);
    expect(inLanguage(null, "ja")).toBe(true);
    expect(readerZone("vi")).toBe("Asia/Ho_Chi_Minh");
    expect(readerZone("ja")).toBe("Asia/Tokyo");
    expect(productLanguages({ languages: [] })).toEqual(["en"]);
    expect(activeLanguage({ languages: ["en", "vi"], language: "ja" })).toBe("en");
  });

  test("languageOf only labels unambiguous scripts", () => {
    expect(languageOf("Hôm nay trời đẹp quá")).toBe("vi");
    expect(languageOf("Ho\u0302m nay \u0111e\u0323p")).toBe("vi");
    expect(languageOf("今日はいい天気")).toBe("ja");
    expect(languageOf("오늘 좋은 하루")).toBe("ko");
    expect(languageOf("สวัสดีครับ")).toBe("th");
    expect(languageOf("Just plain English https://example.com/vi/đẹp")).toBeNull();
    expect(languageOf("C'est déjà l'été à Paris")).toBeNull();
    expect(languageOf("中文句子")).toBeNull();
  });
});

describe("memory-prompt & writing", () => {
  test("filters by language, puts labelled lines after general with win sentence, keeps facts language-free", () => {
    const out = formatMemory([
      mem({ id: "f1", part: "context", channel: null, languages: ["ja"], text: "Local-first Mac app" }),
      mem({ id: "n1", part: "never", channel: null, languages: ["ja"], text: "Never promise cloud sync" }),
      mem({ id: "r1", part: "rule", text: "Short lines", createdAt: 2 }),
      mem({ id: "r2", part: "rule", languages: ["vi"], text: "Use plain southern tone", createdAt: 1 }),
      mem({ id: "r3", part: "rule", languages: ["ja"], text: "Use desu/masu" }),
    ], "threads", undefined, undefined, "vi");
    expect(out).toContain("Local-first Mac app");
    expect(out).toContain("Never promise cloud sync");
    expect(out).not.toContain("Use desu/masu");
    const generalAt = out.indexOf("Rules for Threads:");
    const specificAt = out.indexOf("Rules for Threads in Vietnamese (these win over the general lines above if they disagree):");
    expect(generalAt).toBeGreaterThan(-1);
    expect(specificAt).toBeGreaterThan(generalAt);
  });

  test("remix prompt writes natively, keeps asks/learned English, softens emoji rule and includes hooks", () => {
    const session: RemixSession = {
      id: "s", productId: "p", formatId: starterFormats[0].id, assetId: null, rounds: [], learned: [], draftId: null, createdAt: 0, updatedAt: 0,
      brief: { story: null, answers: {}, facts: [], kept: null, language: "ja" },
    };
    const prompt = buildPrompt({
      round: "direction", product: { name: "Tentacle", siteUrl: null }, format: starterFormats[0],
      memory: "", asset: null, pictures: [], session, steering: "more casual", language: "ja", hooks: ["A plain line that opens a short list"],
    });
    expect(prompt).toContain("Write in Japanese (日本語) like a native speaker, never a translation.");
    expect(prompt).not.toContain("Plain English");
    expect(prompt).toContain("question in English");
    expect(prompt).toContain("short sentence in English");
    expect(prompt).toContain("or a saved rule or tone line allows them");
    expect(prompt).toContain("A plain line that opens a short list");
  });

  test("remix reply checks hooks and supports non-spaced Japanese blanks and cards", () => {
    expect(blanksIn("今週は[今週やめたこと]をやめた")).toEqual(["今週やめたこと"]);
    expect(fillBlanks("今週は[今週やめたこと]をやめた", { 今週やめたこと: "SNS" })).toBe("今週はSNSをやめた");
    expect(blanksIn("quote [sic]")).toEqual([]);
    expect(firstLineOf("一文目。二文目", false)).toEqual({ line: "一文目。", rest: "二文目" });
    expect(namesProduct("今日Tentacleを作った", "Tentacle")).toBe(true);
    const truth = { source: "", known: "", productName: "Tentacle", needed: 1, memory: [], told: false, steered: false, hooks: ["Saved hook"] };
    const checked = checkDirections({
      moment: { parts: ["今週は[今週やめたこと]をやめた"], asks: [{ blank: "今週やめたこと", question: "What did you stop?" }], hook: "saved hook" },
      routine: { parts: ["朝に書く"], asks: [], hook: "Made up hook" },
      lesson: { parts: ["少なく書く"], asks: [] },
      facts: [], learned: [],
    }, truth);
    expect(checked.ok && checked.value.posts.moment.hook).toBe("Saved hook");
    expect(checked.ok && checked.value.posts.routine.hook).toBeNull();
    const lines = checkLines({ first: "別の書き出し", second: "さらにもう一つ", firstHook: "Saved hook", secondHook: "Wrong", learned: [] }, { source: "", known: "", productName: "Tentacle", current: "最初の行", blanks: [], hooks: ["Saved hook"] });
    expect(lines.ok && lines.value.hooks).toEqual(["Saved hook", null]);
    expect(checkLook({ line: "少なく書く" }, { post: "毎日少しずつ、少なく書くことが大事。", pictureIds: [] }).ok).toBe(true);
  });

  test("partsFor uses format examples for the requested language and keeps blanks empty", () => {
    const format = { ...starterFormats[0], examples: { ja: { "Part 1": "最初の行", list: "1. 一つ目" } } };
    const parts = partsFor(format, "ja");
    expect(parts[0].example).toBe("最初の行");
  });
});

describe("store-link", () => {
  const own = "https://apps.apple.com/app/my-app/id123456";
  const other = "https://apps.apple.com/app/other/id999999";
  const opts = { provider: "42001", ownAppId: "123456", channel: "threads", formatName: "Thread with a list", language: "vi" };

  test("tags only own app store link, idempotently, without l=", () => {
    expect(appStoreId(own)).toBe("123456");
    expect(campaignToken(opts)).toBe("threads-thread-with-a-list-vi");
    expect(campaignToken({ channel: "threads", formatName: "A very long format name that exceeds forty characters easily", language: "pt-BR" }).length).toBeLessThanOrEqual(40);
    const tagged = tagStoreLink(own, opts);
    expect(tagged).toContain("pt=42001");
    expect(tagged).toContain("ct=threads-thread-with-a-list-vi");
    expect(tagged).toContain("mt=8");
    expect(tagged).not.toContain("l=");
    expect(tagStoreLink(tagged, opts)).toBe(tagged);
    expect(tagStoreLink(other, opts)).toBe(other);
    expect(tagStoreLink(own, { ...opts, provider: null })).toBe(own);
    expect(tagStoreLinksInText(`Try it: ${own}.`, opts)).toMatch(/mt=8\.$/);
  });
});

describe("posting-hours & comparePosts", () => {
  test("validates hours, picks most specific rule, supports overnight and dual labels", () => {
    expect(checkPostingHours({ from: "18:00", to: "21:00", zone: null })).toEqual({ from: "18:00", to: "21:00", zone: null });
    expect(checkPostingHours({ from: "18:00", to: "18:00", zone: null })).toBeNull();
    expect(checkPostingHours({ from: "18:00", to: "21:00", zone: "Mars/Phobos" })).toBeNull();
    expect(hoursLabel({ from: "18:00", to: "21:00", zone: null })).toBe("6 to 9 pm, reader’s time");
    const overnight = { from: "22:00", to: "02:00", zone: "UTC" };
    expect(inPostingHours(Date.UTC(2026, 0, 1, 23, 0), overnight, "UTC")).toBe(true);
    expect(inPostingHours(Date.UTC(2026, 0, 1, 3, 0), overnight, "UTC")).toBe(false);
    expect(dailyWindowSlots(Date.UTC(2026, 0, 1, 12, 0), 2, { from: "18:00", to: "21:00", zone: "UTC" }, "UTC")[0]).toBe(Date.UTC(2026, 0, 1, 18, 30));
    expect(dualTimeLabel(Date.UTC(2026, 0, 1, 23, 30), "Asia/Ho_Chi_Minh", "America/New_York")).toBe("6:30 for you, 18:30 in New York");
    const general = mem({ id: "g", hours: { from: "09:00", to: "12:00", zone: null } });
    const byFormat = mem({ id: "f", scope: ["fmt"], hours: { from: "12:00", to: "15:00", zone: null } });
    const byLang = mem({ id: "l", languages: ["vi"], hours: { from: "18:00", to: "21:00", zone: null } });
    expect(pickHoursRule([general, byFormat, byLang], "threads", "fmt", "vi")?.id).toBe("l");
    expect(pickHoursRule([general, byFormat], "threads", "fmt", "vi")?.id).toBe("f");
  });

  test("comparePosts marks fewer than 5 as too few to compare", () => {
    const posts = [
      ...Array.from({ length: 5 }, (_, i) => post({ id: `vi-${i}`, language: "vi", metrics: { views: (i + 1) * 100 } })),
      post({ id: "en-1", language: "en", metrics: { views: 9999 } }),
    ];
    const rows = comparePosts(posts, "language");
    expect(rows[0]).toMatchObject({ key: "vi", posts: 5, medianViews: 300, note: null });
    expect(rows[1]).toMatchObject({ key: "en", posts: 1, medianViews: null, note: "too few to compare" });
  });
});

describe("asset-versions", () => {
  test("groups, picks, swaps and summarizes versions", () => {
    const root = asset({ id: "r", file: "en.png", language: "en", versionOf: null });
    const vi = asset({ id: "v", file: "vi.png", language: "vi", versionOf: "r" });
    const all = [root, vi];
    expect(assetCards(all)).toHaveLength(1);
    expect(assetGroup(all, "v").map((a) => a.id)).toEqual(["r", "v"]);
    expect(pickAssetVersion(all, "en.png", "vi")?.asset.id).toBe("v");
    expect(pickAssetVersion(all, "en.png", "ja")?.matched).toBe(false);
    expect(versionSummary(all, ["en", "vi", "ja"])).toBe("2 of 3 languages");
    expect(versionSummary([asset({ language: "none" })], ["en", "vi"])).toBe("No words, fits every language");
    expect(versionSummary([root], ["en", "vi"])).toBe("English only");
    const swapped = swapMediaForLanguage([
      { file: "en.png", mime: "image/png", width: 1, height: 1 },
      { file: "manual.png", mime: "image/png", width: 1, height: 1 },
    ], all, "vi");
    expect(swapped.media.map((m) => m.file)).toEqual(["vi.png", "manual.png"]);
    expect(swapped.missing).toHaveLength(0);
    const missing = swapMediaForLanguage([{ file: "en.png", mime: "image/png", width: 1, height: 1 }], all, "ja");
    expect(missing.missing).toHaveLength(1);
  });
});
