import { afterAll, describe, expect, mock, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildLanguageOptions, allLanguagesValue } from "@/components/shared/language-picker";
import { buildVersionSlots } from "@/components/shared/asset-version-panel";
import { swapMediaForLanguage } from "@/lib/asset-versions";
import { hoursLabel, dualTimeLabel } from "@/lib/posting-hours";
import type { Asset } from "@/lib/types";

mock.module("server-only", () => ({}));
mock.module("next/cache", () => ({ revalidatePath: () => undefined, revalidateTag: () => undefined }));
mock.module("next/headers", () => ({
  headers: async () => new Headers({ host: "127.0.0.1:3000", origin: "http://127.0.0.1:3000" }),
  cookies: async () => ({ get: () => undefined }),
}));

const dir = mkdtempSync(join(tmpdir(), "tentacle-lang-screens-"));
const prevDir = process.env.TENTACLE_DATA_DIR;
process.env.TENTACLE_DATA_DIR = dir;

const { saveProduct } = await import("@/server/db/products");
const { getFormat, listMemory } = await import("@/server/db/create");
const { ensureStarterFormats } = await import("@/server/formats");
const { selectLanguageAction, setFormatLanguagesAction } = await import("@/features/formats/actions");
const { addMemory, setMemoryHours, setMemoryLanguages } = await import("@/features/memory/actions");
const { saveDetail } = await import("@/features/settings/actions");
const { relabelAssetVersionAction, removeAssetVersionAction, setPictureRemovedAction } = await import("@/features/assets/actions");

await ensureStarterFormats();
await saveProduct({
  id: "p-ui", slug: "p-ui", name: "Demo", folderPath: dir, siteUrl: null, repoUrl: null,
  modules: ["posts", "mobile"], icon: null, languages: ["en", "vi"], language: "en", createdAt: 1,
});

afterAll(() => {
  if (prevDir === undefined) delete process.env.TENTACLE_DATA_DIR;
  else process.env.TENTACLE_DATA_DIR = prevDir;
  rmSync(dir, { recursive: true, force: true });
});

const makeAsset = (over: Partial<Asset>): Asset => ({
  id: "a1", productId: "p-ui", kind: "screenshot", name: "Scan", file: "en.png", mime: "image/png",
  width: 100, height: 200, text: null, source: "upload", usedCount: 0, createdAt: 1, ...over,
});

describe("language picker & version slot helpers", () => {
  test("puts product languages first, searches English/own/code, excludes picked, and offers valid custom BCP 47 codes", () => {
    const initial = buildLanguageOptions("", ["vi", "en"]);
    expect(initial.product.map((o) => o.code)).toEqual(["vi", "en"]);
    expect(initial.other.some((o) => o.code === "vi" || o.code === "en")).toBe(false);
    expect(initial.custom).toBeNull();

    const byOwn = buildLanguageOptions("Tiếng Việt", ["en", "vi"]);
    expect(byOwn.product.map((o) => o.code)).toEqual(["vi"]);

    const byCode = buildLanguageOptions("pt-br", ["en"]);
    expect(byCode.other.map((o) => o.code)).toEqual(["pt-BR"]);

    const excluded = buildLanguageOptions("", ["en", "vi"], ["vi"]);
    expect(excluded.product.map((o) => o.code)).toEqual(["en"]);

    const custom = buildLanguageOptions("es-419", ["en"]);
    expect(custom.custom?.code).toBe("es-419");

    const invalid = buildLanguageOptions("not a language", ["en"]);
    expect(invalid.custom).toBeNull();
    expect(invalid.product).toHaveLength(0);
    expect(invalid.other).toHaveLength(0);
    expect(allLanguagesValue).toBe("all");
  });

  test("handles 12 languages and long names cleanly in buildVersionSlots", () => {
    const twelve = ["en", "vi", "es", "fr", "ja", "zh-Hans", "de", "pt-BR", "ko", "th", "it", "nl"];
    const versions = [
      makeAsset({ id: "r", language: "en", file: "en.png" }),
      makeAsset({ id: "v", language: "vi", file: "vi.png", versionOf: "r" }),
      makeAsset({ id: "n", language: "none", file: "plain.png", versionOf: "r" }),
      makeAsset({ id: "u", language: null, file: "mystery.png", versionOf: "r" }),
      makeAsset({ id: "x", language: "sv", file: "sv.png", versionOf: "r" }),
    ];
    const slots = buildVersionSlots(versions, twelve);
    expect(slots).toHaveLength(15);
    expect(slots.slice(0, 5).map((s) => s.language)).toEqual(["en", "vi", "none", null, "sv"]);
    expect(slots.slice(5).every((s) => s.asset === null)).toBe(true);
    expect(slots.slice(5).map((s) => s.language)).toEqual(twelve.slice(2));
    expect(slots.find((s) => s.language === "en")?.asset?.id).toBe("r");
    expect(slots.find((s) => s.language === "vi")?.asset?.id).toBe("v");
    expect(slots.find((s) => s.language === "none")?.label).toBe("No words");
    expect(slots.find((s) => s.asset?.id === "u")?.label).toBe("Not known");
    expect(slots.find((s) => s.language === "sv")?.label).toBe("Swedish");
  });

  test("swaps asset versions and reports missing without touching hand-added media", () => {
    const assets = [
      makeAsset({ id: "r", file: "scan-en.png", language: "en" }),
      makeAsset({ id: "vi", file: "scan-vi.png", language: "vi", versionOf: "r" }),
    ];
    const ok = swapMediaForLanguage([
      { file: "scan-en.png", mime: "image/png", width: 1, height: 1 },
      { file: "hand-added.jpg", mime: "image/jpeg", width: 1, height: 1 },
    ], assets, "vi");
    expect(ok.media.map((m) => m.file)).toEqual(["scan-vi.png", "hand-added.jpg"]);
    expect(ok.missing).toEqual([]);

    const missing = swapMediaForLanguage([{ file: "scan-en.png", mime: "image/png", width: 1, height: 1 }], assets, "es");
    expect(missing.missing).toHaveLength(1);
    expect(missing.missing[0].usingLanguage).toBe("en");
    expect(missing.media[0].file).toBe("scan-en.png");
  });

  test("formats posting hours and dual time labels for readers in another zone", () => {
    expect(hoursLabel({ from: "18:00", to: "21:00", zone: null })).toBe("6 to 9 pm, reader’s time");
    expect(dualTimeLabel(Date.UTC(2026, 0, 1, 23, 30), "Asia/Ho_Chi_Minh", "America/New_York")).toBe("6:30 for you, 18:30 in New York");
  });
});

describe("screen server actions validation and failure cases", () => {
  test("setFormatLanguagesAction normalizes codes and rejects invalid ones", async () => {
    const ok = await setFormatLanguagesAction("starter-thread", ["vi", "pt-br", "vi"]);
    expect(ok.ok).toBe(true);
    expect((await getFormat("starter-thread"))?.languages).toEqual(["vi", "pt-BR"]);

    const cleared = await setFormatLanguagesAction("starter-thread", []);
    expect(cleared.ok).toBe(true);
    expect((await getFormat("starter-thread"))?.languages ?? null).toBeNull();

    const bad = await setFormatLanguagesAction("starter-thread", ["not-a-lang"]);
    expect(bad.ok).toBe(false);
  });

  test("selectLanguageAction remembers valid language and rejects invalid input", async () => {
    const ok = await selectLanguageAction("p-ui", "ja");
    expect(ok).toEqual({ ok: true, data: "ja" });
    const bad = await selectLanguageAction("p-ui", "???");
    expect(bad.ok).toBe(false);
  });

  test("addMemory, setMemoryLanguages and setMemoryHours enforce language & hours rules", async () => {
    const created = await addMemory("p-ui", "rule", "Post in the evening", "threads", null, ["vi", "en"], { from: "18:00", to: "21:00", zone: null });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const saved = (await listMemory("p-ui")).find((m) => m.id === created.data);
    expect(saved?.languages).toEqual(["vi", "en"]);
    expect(saved?.hours).toEqual({ from: "18:00", to: "21:00", zone: null });

    expect((await addMemory("p-ui", "context", "Local app", null, null, ["vi"])).ok).toBe(false);
    expect((await addMemory("p-ui", "never", "Never hype", null, null, ["vi"])).ok).toBe(false);
    expect((await addMemory("p-ui", "hook", "Opening line", "threads", null, null, { from: "18:00", to: "21:00", zone: null })).ok).toBe(false);
    expect((await addMemory("p-ui", "rule", "Bad window", "threads", null, null, { from: "18:00", to: "18:00", zone: null })).ok).toBe(false);
    expect((await setMemoryLanguages("p-ui", created.data, ["bad code"])).ok).toBe(false);
    expect((await setMemoryHours("p-ui", created.data, { from: "09:00", to: "12:00", zone: "Mars/Base" })).ok).toBe(false);
  });

  test("saveDetail validates App Store provider number (appleCampaign)", async () => {
    expect((await saveDetail("p-ui", "appleCampaign", "123456")).ok).toBe(true);
    expect((await saveDetail("p-ui", "appleCampaign", "abc123")).ok).toBe(false);
    expect((await saveDetail("p-ui", "appleCampaign", "")).ok).toBe(true);
  });

  test("asset version actions fail cleanly on missing ids", async () => {
    expect((await relabelAssetVersionAction("missing", "vi")).ok).toBe(false);
    expect((await removeAssetVersionAction("missing")).ok).toBe(false);
    expect((await setPictureRemovedAction("missing", true)).ok).toBe(false);
  });
});
