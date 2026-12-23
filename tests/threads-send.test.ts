import { afterAll, beforeAll, beforeEach, expect, mock, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Draft, PostPart } from "@/lib/types";
import { startFakeBuffer } from "./fake-buffer";

mock.module("server-only", () => ({}));
const { connectBuffer } = await import("@/server/connections");
const { getDraft, saveDraft } = await import("@/server/db/posts");
const { assignChannel, saveProduct } = await import("@/server/db/products");
const { readTimes, sendDraft, undoSend, updateScheduled } = await import("@/server/posts");

const dir = mkdtempSync(join(tmpdir(), "tentacle-threads-"));
const fake = startFakeBuffer();
const before = { dir: process.env.TENTACLE_DATA_DIR, url: process.env.TENTACLE_FAKE_BUFFER_URL };
const restore = (name: string, value: string | undefined) => { if (value === undefined) delete process.env[name]; else process.env[name] = value; };
beforeAll(async () => {
  process.env.TENTACLE_DATA_DIR = dir; process.env.TENTACLE_FAKE_BUFFER_URL = fake.url;
  await saveProduct({ id: "p", slug: "p", name: "Tentacle", folderPath: dir, siteUrl: null, repoUrl: null, modules: ["posts"], icon: null, createdAt: 1 });
  await connectBuffer("stand-in-key-123");
  for (const id of ["ch-threads", "ch-x", "ch-linkedin"]) await assignChannel(id, "p");
});
beforeEach(() => { fake.state.trouble = "none"; });
afterAll(() => { fake.stop(); restore("TENTACLE_DATA_DIR", before.dir); restore("TENTACLE_FAKE_BUFFER_URL", before.url); rmSync(dir, { recursive: true, force: true }); });

const part = (text: string): PostPart => ({ text, media: [] });
const three = [part("one"), part("two"), part("three")];
let count = 0;
async function draft([first, ...more]: PostPart[], change: Partial<Draft> = {}) {
  const saved: Draft = { id: `d${++count}`, productId: "p", title: first.text, caption: first.text, media: [], source: null, more, joined: [], channelIds: ["ch-threads"], formatName: null, remixId: null, createdAt: 1, updatedAt: 1, ...change };
  await saveDraft(saved);
  return saved;
}
const later = (hours: number) => ({ mode: "schedule" as const, dueAt: Math.floor(Date.now() / 60_000) * 60_000 + hours * 3_600_000 });
const atBuffer = (id: string | null) => fake.state.posts.find((p) => p.id === id);
const partsAt = (id: string | null) => (atBuffer(id)?.metadata as { thread: { text: string }[] } | null)?.thread.map((t) => t.text);

test("every part reaches Buffer in order, and undo brings the whole draft back", async () => {
  const [post] = await sendDraft(await draft(three), later(30));
  expect(post).toMatchObject({ state: "scheduled", caption: "one", more: three.slice(1) });
  expect(partsAt(post.bufferPostId)).toEqual(["one", "two", "three"]);
  expect((await undoSend(post.groupId)).more).toEqual(three.slice(1));
  expect(atBuffer(post.bufferPostId)).toBeUndefined();
});

test("half a thread is taken back out, and the draft stays", async () => {
  fake.state.trouble = "drop-part";
  const waiting = fake.state.posts.length;
  const saved = await draft(three);
  await expect(sendDraft(saved, later(31))).rejects.toThrow("Buffer kept 1 of 3 parts");
  expect(fake.state.posts).toHaveLength(waiting);
  expect((await getDraft(saved.id))?.more).toEqual(three.slice(1));
});

test("an open blank or an extra-long part never leaves", async () => {
  const creates = fake.state.creates;
  await expect(sendDraft(await draft([part("I stopped [what you stopped]")]), later(32))).rejects.toThrow("Fill in [what you stopped] first.");
  await expect(sendDraft(await draft([part("one"), part("a".repeat(501))]), later(32))).rejects.toThrow("Part 2 is 1 over");
  expect(fake.state.creates).toBe(creates);
});

test("a channel without threads needs them joined, and the others keep their parts", async () => {
  const both = ["ch-threads", "ch-linkedin"];
  await expect(sendDraft(await draft(three, { channelIds: both }), later(33))).rejects.toThrow("can’t post a thread");
  const sent = await sendDraft(await draft(three, { channelIds: both, joined: ["ch-linkedin"] }), later(33));
  expect(sent.map((p) => partsAt(p.bufferPostId))).toEqual([["one", "two", "three"], undefined]);
  expect(atBuffer(sent[1].bufferPostId)?.text).toBe("one\n\ntwo\n\nthree");
});

test("a taken time is refused, and the post that has it stays", async () => {
  const when = later(40);
  const [first] = await sendDraft(await draft([part("first")]), when);
  await expect(sendDraft(await draft([part("second")]), when)).rejects.toThrow("That time is taken by “first”");
  expect(atBuffer(first.bufferPostId)).toBeDefined();
  const times = await readTimes(["ch-threads"]);
  expect(times.taken).toContainEqual({ at: when.dueAt, title: "first" });
  expect(times.free).not.toContain(when.dueAt);
});

test("moving a thread sends all of it again, and new words replace every part", async () => {
  const [post] = await sendDraft(await draft(three), later(50));
  await updateScheduled(post.groupId, { dueAt: later(51).dueAt });
  expect(partsAt(post.bufferPostId)).toEqual(["one", "two", "three"]);
  const [changed] = await updateScheduled(post.groupId, { parts: [part("uno"), part("dos")] });
  expect(partsAt(post.bufferPostId)).toEqual(["uno", "dos"]);
  expect(changed).toMatchObject({ title: "uno", caption: "uno", more: [part("dos")] });
});
