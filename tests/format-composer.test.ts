import { afterAll, beforeAll, expect, mock, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { channelNames } from "@/lib/channels";
import { firstLineOf } from "@/lib/remix-rules";
import { replySchemas } from "@/lib/remix-reply";
import { exampleText, ordered, partsFor, postAnchor, postExamples, postGroups, reinsert, togglePost } from "@/lib/composer";
import { buildPrompt } from "@/lib/remix-prompt";
import { starterFormats } from "@/lib/starter-formats";

mock.module("server-only", () => ({}));
mock.module("next/headers", () => ({
  headers: async () => new Headers({ host: "127.0.0.1:3000", origin: "http://127.0.0.1:3000" }),
  cookies: async () => ({ get: () => undefined }),
}));
mock.module("next/cache", () => ({ revalidatePath: () => undefined }));

const dir = mkdtempSync(join(tmpdir(), "tentacle-composer-"));
const previous = process.env.TENTACLE_DATA_DIR;
const { saveProduct } = await import("@/server/db/products");
const { getFormat, listFormats, listMemory, saveMemory, setFormatRemoved } = await import("@/server/db/create");
const { createFormat, editFormat, restorePart } = await import("@/features/formats/actions");
const { addMemory, changeScope, copyChannelMemory, copyFromThreads, undoScope } = await import("@/features/memory/actions");
const { ensureStarterFormats } = await import("@/server/formats");
const { ensureStarterWriting, memoryPrompt } = await import("@/server/memory");

beforeAll(async () => {
  process.env.TENTACLE_DATA_DIR = dir;
  for (const id of ["one", "two"]) await saveProduct({
    id, slug: id, name: id, folderPath: dir, siteUrl: null, repoUrl: null, modules: ["posts"], icon: null, createdAt: 1,
  });
  await ensureStarterFormats();
});
afterAll(() => {
  if (previous === undefined) delete process.env.TENTACLE_DATA_DIR;
  else process.env.TENTACLE_DATA_DIR = previous;
  rmSync(dir, { recursive: true, force: true });
});

test("new channels have three unstudied starters, and title channels have named positions", () => {
  expect(channelNames).toEqual(["threads", "reddit", "x", "youtube", "linkedin"]);
  for (const channel of ["x", "youtube"]) {
    const rows = starterFormats.filter(f => f.channel === channel);
    expect(rows).toHaveLength(3);
    expect(rows.every(f => f.why === "Not studied")).toBe(true);
  }
  const positions = (ch: string) => partsFor(starterFormats.find(f => f.channel === ch)!).map(p => p.place);
  expect(positions("youtube")).toEqual(["Video", "Title", "Description"]);
  expect(positions("reddit")).toEqual(["Title", "Post"]);
});

test("upgrades old starter evidence and scope once without replacing a correction", async () => {
  const row = { productId: "one", part: "hook" as const, channel: "threads" as const, createdAt: 1 };
  await saveMemory({ ...row, id: "starter:one:threads:wrong-plainly", text: "Something you got wrong, said plainly", scope: ["starter-question"], evidence: "Starter" });
  await saveMemory({ ...row, id: "starter:one:threads:narrow-question", text: "A narrow question people can answer in a line", evidence: "Starter" });
  await saveMemory({ ...row, id: "starter:one:threads:short-list", text: "A plain line that opens a short list", evidence: "Starter" });
  await saveMemory({ ...row, id: "starter:one:threads:real-number", text: "My version", evidence: "You corrected this" });
  await ensureStarterWriting("one", "one");
  const items = await listMemory("one");
  for (const slug of ["wrong-plainly", "narrow-question"]) {
    expect(items.find(m => m.id.endsWith(slug))?.evidence).toBe("No result yet");
  }
  expect(items.find(m => m.id.endsWith("wrong-plainly"))?.scope).toEqual(["starter-question"]);
  const youtube = items.filter(m => m.channel === "youtube");
  expect(youtube).toHaveLength(3);
  expect(youtube.every(m => m.evidence === "Not studied")).toBe(true);
  expect(youtube.find(m => m.part === "hook")).toMatchObject({ text: "What it does, in plain words", scope: null });
  expect(youtube.find(m => m.text === "Every post needs a video")?.scope).toBeNull();
  expect(youtube.find(m => m.text === "One action per video")?.scope).toEqual(["starter-youtube-screenshot"]);
  expect(items.find(m => m.id.endsWith("short-list"))).toMatchObject({ scope: ["starter-thread"], evidence: "6.5× a normal post, but only 21 posts" });
  expect(items.find(m => m.id.endsWith("real-number"))).toMatchObject({ scope: null, text: "My version", evidence: "You corrected this" });
});

test("scopes reject empty, cross-channel, duplicate, missing, oversized and removed selections, including on edit", async () => {
  const id = "starter-question";
  const added = await addMemory("one", "hook", "Question opener", "threads", [id]);
  if (!added.ok) throw Error(added.error);
  await setFormatRemoved(id, true);
  for (const scope of [[], [id], ["starter-reddit-question"], ["unknown"], ["starter-thread", "starter-thread"], Array(51).fill(id)]) {
    expect((await addMemory("one", "rule", "Test", "threads", scope)).ok).toBe(false);
    expect((await changeScope("one", added.data, scope)).ok).toBe(false);
  }
  expect((await addMemory("one", "context", "Test", null, ["starter-thread"])).ok).toBe(false);
  const changed = await changeScope("one", added.data, null);
  if (!changed.ok) throw Error(changed.error);
  expect((await undoScope("one", added.data, changed.data)).ok).toBe(true);
  expect((await listMemory("one")).find(m => m.id === added.data)?.scope).toEqual([id]);
  await setFormatRemoved(id, false);
});

test("prompt honors edited starter parts, applicable hooks and rules across reseeding", async () => {
  const id = "starter-thread";
  const [first, second, last] = partsFor(starterFormats[0]);
  const parts = [{ ...first, label: "Opening", hint: "Start gently", example: "quiet words" }, second, last];
  expect((await editFormat(id, "My list", parts)).ok).toBe(true);
  await ensureStarterFormats();
  const format = (await getFormat(id))!;
  expect(format).toMatchObject({ name: "My list", parts, edited: true });
  await addMemory("one", "hook", "Excluded opener", "threads", ["starter-question"]);
  const memory = await memoryPrompt("one", "threads", id);
  const prompt = buildPrompt({ memory, format, product: { name: "Demo", siteUrl: null }, round: "direction", asset: null, pictures: [], steering: null,
    session: { id: "r", productId: "one", formatId: id, assetId: null, rounds: [], learned: [], draftId: null, createdAt: 1, updatedAt: 1,
      brief: { story: null, answers: {}, kept: null, facts: [] } } });
  for (const word of ["exactly 2", "Opening", "Start gently", "quiet words", "short list", "store link", "No quote cards"]) expect(prompt).toContain(word);
  expect(prompt).toContain("Never invent a person, story, quote or number");
  expect(prompt).toContain("Never claim to be the only, first or best");
  expect(prompt).toContain("one per post");
  expect(prompt).toContain("Short list");
  expect(prompt).not.toContain("Excluded opener");
  const other = await memoryPrompt("one", "threads", "starter-question");
  expect(other).not.toContain("short list");
  expect(other).not.toContain("store link");
  expect(other).toContain("No quote cards");
});

test("the starter groups three editable parts into two posts and keeps the list after a hook change", () => {
  const format = starterFormats[0];
  const parts = partsFor(format);
  expect(parts.map(p => p.place)).toEqual(["Part 1", "Part 1", "Part 2"]);
  expect(new Set(parts.map(p => p.id)).size).toBe(3);
  expect(parts[2].hint).toBe("What the list leaves out, then the store link");
  const examples = postExamples(parts);
  const empty = [parts[0], { ...parts[1], example: "" }];
  expect(postExamples(empty, true)[0].example).toContain("Short list");
  expect(exampleText(empty)).toBe(parts[0].example);
  expect(examples.map(p => p.example)).toEqual(format.example.split("\n\n"));
  expect(exampleText(parts)).toBe(format.example);
  expect(firstLineOf(examples[0].example, true).rest).toBe("\n" + parts[1].example);
  expect(replySchemas.direction(postGroups(parts).length)).toMatchObject({
    properties: { moment: { properties: { parts: { minItems: 2, maxItems: 2 } } } },
  });
  expect(postGroups(partsFor({ ...format, id: "legacy" }))).toHaveLength(3);
});

test("grouping, moving, removing and undo preserve post boundaries", async () => {
  const parts = partsFor(starterFormats[0]);
  const [a, b, c] = parts;
  const split = togglePost(parts, 1);
  expect(split.map(p => p.place)).toEqual(["Part 1", "Part 2", "Part 3"]);
  expect(togglePost(split, 1)).toEqual(parts);
  expect(postGroups(togglePost(parts, 2))).toHaveLength(1);
  expect(ordered("threads", [c, a, b]).map(p => p.place)).toEqual(["Part 1", "Part 2", "Part 2"]);
  expect(reinsert("threads", ordered("threads", [a, c]), b, 1, postAnchor(parts, 1))).toEqual(parts);
  const restored = reinsert("threads", ordered("threads", [c, a]), b, 1, postAnchor(parts, 1));
  expect(postGroups(restored).map(group => group.map(p => p.id))).toEqual([[c.id], [a.id, b.id]]);
  expect(reinsert("threads", ordered("threads", [split[0], split[2]]), split[1], 1)).toEqual(split);
  const created = await createFormat("threads");
  if (!created.ok) throw Error(created.error);
  expect((await editFormat(created.data, "Grouped", parts)).ok).toBe(true);
  expect((await getFormat(created.data))?.example).toBe(starterFormats[0].example);
  for (const invalid of [[c], [a, split[2]], [a, c, b]]) {
    expect((await editFormat(created.data, "Invalid", invalid)).ok).toBe(false);
  }
});

test("part limits and Undo preserve current content", async () => {
  const created = await createFormat("threads");
  if (!created.ok) throw Error(created.error);
  const id = created.data;
  const initial = (await getFormat(id))!;
  expect(initial.name).toBe("New format");
  expect(initial.parts).toHaveLength(1);
  const [part] = partsFor(initial);
  const save = (patch: Partial<typeof part>, name = "OK") => editFormat(id, name, [{ ...part, ...patch }]);
  for (const name of [" ", "x".repeat(61)]) expect((await save({}, name)).ok).toBe(false);
  for (const patch of [{ label: "" }, { label: "x".repeat(61) }, { hint: "x".repeat(161) }, { example: "x".repeat(501) }, { place: "Title" }]) {
    expect((await save(patch)).ok).toBe(false);
  }
  expect((await editFormat(id, "Test", [])).ok).toBe(false);
  const nine = Array.from({ length: 9 }, (_, i) => ({ ...part, id: String(i), place: "Part " + (i + 1) }));
  expect((await editFormat(id, "Test", nine)).ok).toBe(false);
  expect((await editFormat(id, "Test", nine.slice(0, 8))).ok).toBe(true);
  expect((await save({ label: "x".repeat(60), hint: "h".repeat(160), example: "e".repeat(500) }, "x".repeat(60))).ok).toBe(true);
  expect((await restorePart(id, nine[1], 0)).ok).toBe(true);
  expect((await getFormat(id))?.parts?.map(p => p.id)).toEqual(["1", part.id]);
});

test("copy maps existing and new formats, skips orphaned hooks, preserves scope across products", async () => {
  await addMemory("one", "rule", "Shared rule", "threads", ["starter-question", "starter-thread"]);
  await addMemory("one", "hook", "Orphan", "threads", ["starter-apps"]);
  await setFormatRemoved("starter-apps", true);
  expect((await copyFromThreads("one", "x")).ok).toBe(true);
  const x = (await listMemory("one")).filter(m => m.channel === "x");
  const source = (await getFormat("starter-thread"))!;
  const copied = (await listFormats()).find(f => f.channel === "x" && f.name === source.name)!;
  expect(x.find(m => m.text === "Shared rule")?.scope).toEqual(["starter-x-question", copied.id]);
  expect(x.some(m => m.text === "Orphan")).toBe(false);
  expect((await copyChannelMemory("two", "one", "x")).ok).toBe(true);
  expect((await listMemory("two")).find(m => m.text === "Shared rule")?.scope).toEqual(["starter-x-question", copied.id]);
});
