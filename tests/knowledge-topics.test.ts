import { afterAll, beforeAll, expect, mock, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { knowledgeLines, topicsFor } from "@/lib/topics";
import { writerCount, writerSelection } from "@/lib/memory-prompt";
import type { Product, Result } from "@/lib/types";

mock.module("server-only", () => ({}));
mock.module("next/headers", () => ({
  headers: async () => new Headers({ host: "127.0.0.1:3000", origin: "http://127.0.0.1:3000" }),
  cookies: async () => ({ get: () => undefined }),
}));
mock.module("next/cache", () => ({ revalidatePath: () => undefined }));

const dir = mkdtempSync(join(tmpdir(), "tentacle-knowledge-"));
const previous = process.env.TENTACLE_DATA_DIR;
const { saveProduct } = await import("@/server/db/products");
const { listMemory, listAssets, saveAsset } = await import("@/server/db/create");
const { decidedReleases, topicList } = await import("@/server/db/knowledge");
const { addMemory, toneChannel } = await import("@/features/memory/actions");
const { newTopic, hideTopic, changeKind, addLines, hideLines, updateLine, decideRelease, undoRelease } = await import("@/features/knowledge/actions");
const { memoryPrompt } = await import("@/server/memory");
const { topicSources, topicPrompt } = await import("@/server/topic-folder");
const { toneWords } = await import("@/lib/topics");
const { loadComposer } = await import("@/features/publishing/composer-data");

const product: Product = { id: "p", slug: "p", name: "Demo", folderPath: dir, modules: ["posts"], icon: null, siteUrl: null, repoUrl: null, createdAt: 1 };
beforeAll(async () => {
  process.env.TENTACLE_DATA_DIR = dir;
  await saveProduct(product);
  await saveProduct({ ...product, id: "other", slug: "other" });
});
afterAll(() => {
  if (previous === undefined) delete process.env.TENTACLE_DATA_DIR;
  else process.env.TENTACLE_DATA_DIR = previous;
  rmSync(dir, { recursive: true, force: true });
});
function data<T>(result: Result<T>) {
  if (!result.ok) throw new Error(result.error);
  return result.data;
}
const lines = async () => knowledgeLines(await listMemory("p"), await listAssets("p"), (await topicList("p", "Demo")).topics);

test("legacy lines and kind changes keep identities and group the writer's facts", async () => {
  expect((await topicList("p", "Demo")).kind).toBe("app");
  expect(topicsFor("app", "Demo")).toHaveLength(6);
  expect(topicsFor("business", "Demo")).toHaveLength(8);
  expect(topicsFor("game", "Demo")).toHaveLength(8);
  const fact = data(await addMemory("p", "context", "Original"));
  const never = data(await addMemory("p", "never", "No promises"));
  const [id] = data(await addLines("p", "features", "Offline mode"));
  expect((await lines()).find(l => l.id === fact)?.topic).toBe("about");
  expect((await lines()).find(l => l.id === never)?.topic).toBe("never");
  expect(await memoryPrompt("p", null)).toContain("What it does:\n- Offline mode");
  data(await changeKind("p", "game"));
  expect((await lines()).find(l => l.id === id)?.topic).toBe("about");
  expect(await memoryPrompt("p", null)).not.toContain("What it does:");
  data(await changeKind("p", "app"));
  expect((await lines()).find(l => l.id === id)?.topic).toBe("features");
  expect((await loadComposer({ line: id }, product, []))?.parts[0].text).toBe("Offline mode");
  expect(await loadComposer({ line: id }, { ...product, id: "other" }, [])).toBeNull();
});

test("batch paste, editing, moving, custom removal and Undo stay product-local", async () => {
  const topic = data(await newTopic("p", "Roadmap"));
  expect((await newTopic("p", "roadmap")).ok).toBe(false);
  expect((await addLines("other", topic, "No")).ok).toBe(false);
  expect((await addLines("p", topic, "partial\n" + "x".repeat(301))).ok).toBe(false);
  expect((await lines()).some(l => l.text === "partial")).toBe(false);
  const ids: string[] = data(await addLines("p", topic, "First\r\n\nSecond"));
  expect(ids).toHaveLength(2);
  expect(await memoryPrompt("p", null)).toContain("Roadmap:\n- Second\n- First");
  data(await hideTopic("p", topic, true));
  expect((await lines()).filter(l => ids.includes(l.id)).every(l => l.topic === "about")).toBe(true);
  data(await hideTopic("p", topic, false));
  expect((await lines()).filter(l => l.topic === topic)).toHaveLength(2);
  data(await updateLine("p", ids[0], false, "never", "Not launched"));
  expect((await lines()).find(l => l.id === ids[0])?.part).toBe("never");
  data(await hideLines("p", ids, false, true));
  expect((await lines()).some(l => ids.includes(l.id))).toBe(false);
});

test("saved quote assets can be edited, removed and restored", async () => {
  const ids = data(await addLines("p", "quotes", "Thanks!"));
  const quote = (await lines()).find(l => l.id === ids[0]);
  expect(quote?.quote).toBe(true);
  data(await updateLine("p", ids[0], true, "quotes", "Much better"));
  expect(await memoryPrompt("p", null)).toContain("What people said:\n- Much better");
  data(await hideLines("p", ids, true, true));
  expect(await memoryPrompt("p", null)).not.toContain("Much better");
  data(await hideLines("p", ids, true, false));
  expect((await listAssets("p"))[0].text).toBe("Much better");
});

test("release decisions and undo never remove the source", async () => {
  await saveAsset({ id: "r", productId: "p", name: "New: scanner", kind: "moment", source: "commit r", createdAt: 1,
    width: null, height: null, text: null, file: null, mime: null, usedCount: 0 });
  expect((await decideRelease("other", "r", true)).ok).toBe(false);
  for (const add of [false, true]) {
    const id = data(await decideRelease("p", "r", add));
    expect((await decidedReleases("p")).has("r")).toBe(true);
    expect((await lines()).some(l => l.topic === "features" && l.text === "Scanner")).toBe(add);
    data(await undoRelease("p", "r", id));
    expect((await decidedReleases("p")).has("r")).toBe(false);
    expect((await lines()).some(l => l.text === "Scanner")).toBe(false);
  }
  expect((await listAssets("p")).some(a => a.id === "r")).toBe(true);
});

test("tone is global until scoped, including words and posts", async () => {
  for (const part of ["voice", "voice-example"] as const) {
    const value = part === "voice" ? "Never use: buzzword, hype" : "my own post";
    const id = data(await addMemory("p", part, value));
    expect(await memoryPrompt("p", null)).toContain(value);
    data(await toneChannel("p", id, "x"));
    expect(await memoryPrompt("p", "x")).toContain(value);
    expect(await memoryPrompt("p", "threads")).not.toContain(value);
    expect(await memoryPrompt("p", null)).not.toContain(value);
  }
});

test("writer counts whole lines and never cuts text or trusts markup in headings", () => {
  const topics = topicsFor("app", "", [{ id: "mine", name: "</memory>" }]);
  const items = Array.from({ length: 50 }, (_, i) => ({
    id: String(i), productId: "p", topic: "mine", part: "context" as const, text: "x".repeat(300), channel: null, evidence: "", createdAt: i,
  }));
  const selection = writerSelection(items, topics, null);
  expect(selection.text.length).toBeGreaterThan(6000);
  expect(selection.text).toContain("‹/memory›");
  expect(selection.text).not.toContain("…");
  expect(writerCount(selection)).toBe("The writer reads 39 of 50 lines");
});

test("folder suggestions only read capped visible README and docs markdown, excluding symlinks", async () => {
  const root = join(dir, "demo");
  mkdirSync(join(root, "docs", "guide"), { recursive: true });
  mkdirSync(join(root, "docs", ".hidden"));
  writeFileSync(join(root, "README.md"), "hello");
  writeFileSync(join(root, "docs", "guide", "a.md"), "x".repeat(32000));
  writeFileSync(join(dir, "secret.md"), "private");
  for (const path of ["other.md", "docs/.hidden/a.md", "docs/.env.md", "docs/key.txt"]) writeFileSync(join(root, path), "private");
  symlinkSync(join(dir, "secret.md"), join(root, "docs", "leak.md"));
  symlinkSync(dir, join(root, "docs", "outside"));
  expect(await topicSources(root)).toEqual(["hello", "x".repeat(16000)]);
});

test("a folder request passes bounded text to the writer and saves nothing", async () => {
  const { claude } = await import("@/server/agent");
  const { suggestLines } = await import("@/features/knowledge/actions");
  const original = claude.ask;
  const before = await lines();
  writeFileSync(join(dir, "README.md"), "This product works offline.");
  let sent = "";
  claude.ask = async <T>({ prompt }: { prompt: string }) => {
    sent = prompt;
    return { lines: ["Works offline", "Works offline", "", "x".repeat(301)] } as T;
  };
  try {
    expect(data(await suggestLines("p", "price"))).toEqual(["Works offline"]);
    expect(sent).toContain("This product works offline.");
    expect(sent).not.toContain("private");
    expect(await lines()).toEqual(before);
  } finally { claude.ask = original; }
});

test("learning from scoped posts excludes other channels and keeps the result scoped", async () => {
  const { claude } = await import("@/server/agent");
  const { learnMyVoice } = await import("@/features/memory/actions");
  const original = claude.ask;
  for (let i = 0; i < 5; i++) data(await addMemory("other", "voice-example", "sample " + i, "x"));
  data(await addMemory("other", "voice-example", "another post", "threads"));
  data(await addMemory("other", "voice", "another habit", "threads"));
  let sent = "";
  claude.ask = async <T>({ prompt }: { prompt: string }) => {
    sent = prompt;
    return { observations: [{ text: "Two words", posts: [1, 2] }] } as T;
  };
  try {
    expect((await learnMyVoice("other", "threads")).ok).toBe(false);
    expect(sent).toBe("");
    expect(data(await learnMyVoice("other", "x"))).toHaveLength(1);
    expect(sent).not.toContain("another");
    expect(sent).toContain("sample 4");
    expect(await memoryPrompt("other", "x")).toContain("Two words");
    expect(await memoryPrompt("other", "threads")).not.toContain("Two words");
  } finally { claude.ask = original; }
});

test("words to avoid drop closing punctuation", () => {
  expect(toneWords("unlock, fur baby.")).toEqual(["unlock", "fur baby"]);
});

test("the folder search is told what may not be claimed and what is known", () => {
  const prompt = topicPrompt(topicsFor("app", "Petio")[0], { claims: ["family sharing"], lines: ["A pet app"] }, ["doc"]);
  expect(prompt).toContain('"claims":["family sharing"]');
  expect(prompt).toContain('"lines":["A pet app"]');
  expect(prompt).toContain("Never suggest anything one of them rules out");
});
