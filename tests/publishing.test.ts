import { afterAll, beforeAll, beforeEach, expect, mock, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Draft } from "../src/lib/types";
import { startFakeBuffer } from "./fake-buffer";

mock.module("server-only", () => ({}));
const dir = mkdtempSync(join(tmpdir(), "tentacle-test-"));
const fake = startFakeBuffer();
process.env.TENTACLE_DATA_DIR = dir;
process.env.TENTACLE_FAKE_BUFFER_URL = fake.url;

const { connectBuffer, getConnection } = await import("../src/server/connections");
const { getDraft, listDrafts, listPosts, saveDraft } = await import("../src/server/db/posts");
const { assignChannel, listChannels, saveProduct } = await import("../src/server/db/products");
const { run } = await import("../src/server/db");
const { retryPost, sendDraft, syncPosts, undoSend, updateScheduled } = await import("../src/server/posts");

const log = console.error;
let n = 0;
async function draft(change: Partial<Draft> = {}): Promise<Draft> {
  const d: Draft = { id: `d${++n}`, productId: "p1", title: "", caption: `hello ${n}`, media: [], channelIds: ["ch-threads"], formatName: null, remixId: null, createdAt: Date.now(), updatedAt: Date.now(), ...change };
  await saveDraft(d);
  return d;
}

beforeAll(async () => {
  console.error = () => undefined;
  await saveProduct({ id: "p1", slug: "p1", name: "P1", folderPath: "/", siteUrl: null, repoUrl: null, areas: ["growth"], iconAssetId: null, createdAt: 1 });
  await connectBuffer("stand-in-key-123");
  for (const c of await listChannels()) await assignChannel(c.id, "p1");
});
beforeEach(async () => {
  fake.state.trouble = "none"; fake.state.posts = []; fake.state.creates = 0;
  await run("DELETE FROM post"); await run("DELETE FROM draft");
});
afterAll(() => { console.error = log; fake.stop(); rmSync(dir, { recursive: true, force: true }); });

test("one draft on two channels makes one post on each, as one group", async () => {
  const d = await draft({ channelIds: ["ch-threads", "ch-x"] });
  const posts = await sendDraft(d, { mode: "queue" });
  expect(posts.map((p) => [p.state, p.groupId])).toEqual([["scheduled", d.id], ["scheduled", d.id]]);
  expect(await listDrafts("p1")).toHaveLength(0);
});

test("a double click sends once", async () => {
  const d = await draft();
  const results = await Promise.allSettled([sendDraft(d, { mode: "queue" }), sendDraft(d, { mode: "queue" })]);
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  await expect(sendDraft(d, { mode: "queue" })).rejects.toThrow("already sent");
  expect(fake.state.creates).toBe(1);
});

test("a rejected post keeps the draft and says why", async () => {
  fake.state.trouble = "reject";
  const d = await draft();
  await expect(sendDraft(d, { mode: "queue" })).rejects.toThrow("Buffer says no");
  expect(await listDrafts("p1")).toHaveLength(1);
  expect(await listPosts("p1", ["failed", "sending", "scheduled"])).toHaveLength(0);
});

test("a lost answer is never sent twice", async () => {
  fake.state.trouble = "lose-answer";
  const [post] = await sendDraft(await draft(), { mode: "queue" });
  expect(post.state).toBe("sending");
  fake.state.trouble = "none";
  expect((await retryPost(post.id)).state).toBe("scheduled");
  expect(fake.state.creates).toBe(1);
});

test("a lost answer is also found by the next check of Buffer, without a duplicate row", async () => {
  fake.state.trouble = "lose-answer";
  await sendDraft(await draft(), { mode: "queue" });
  fake.state.trouble = "none";
  await syncPosts({ force: true });
  expect((await listPosts("p1", ["scheduled", "sending"])).map((p) => p.state)).toEqual(["scheduled"]);
});

test("an absent post is only sent again after a minute", async () => {
  fake.state.trouble = "lose-answer";
  const [post] = await sendDraft(await draft(), { mode: "queue" });
  fake.state.trouble = "none"; fake.state.posts = [];
  await expect(retryPost(post.id)).rejects.toThrow("Try again in a minute");
  await run("UPDATE post SET created_at = created_at - 120000");
  expect((await retryPost(post.id)).state).toBe("scheduled");
  expect(fake.state.creates).toBe(2);
});

test("undo removes it from Buffer and brings the draft back", async () => {
  const d = await draft();
  await sendDraft(d, { mode: "queue" });
  expect((await undoSend(d.id)).caption).toBe(d.caption);
  expect(fake.state.posts).toHaveLength(0);
  expect((await listDrafts("p1")).map((x) => x.id)).toEqual([d.id]);
  expect((await sendDraft((await getDraft(d.id))!, { mode: "queue" }))[0].state).toBe("scheduled");
});

test("undo refuses once the post went out", async () => {
  const d = await draft();
  await sendDraft(d, { mode: "queue" });
  fake.state.posts[0].status = "sent";
  await expect(undoSend(d.id)).rejects.toThrow("already went out");
  expect(fake.state.posts).toHaveLength(1);
});

test("an answer Tentacle can't use never counts as removed", async () => {
  const d = await draft();
  await sendDraft(d, { mode: "queue" });
  fake.state.trouble = "validation";
  await expect(undoSend(d.id)).rejects.toThrow();
  expect(await listPosts("p1", ["scheduled"])).toHaveLength(1);
});

test("changes in Buffer show up here", async () => {
  const [a, b] = [await draft(), await draft()];
  await sendDraft(a, { mode: "queue" }); await sendDraft(b, { mode: "queue" });
  fake.state.posts = fake.state.posts.slice(1);
  Object.assign(fake.state.posts[0], { status: "sent", sentAt: new Date().toISOString(), metrics: [{ type: "views", value: 42 }], metricsUpdatedAt: new Date().toISOString() });
  await syncPosts({ force: true });
  expect(await listPosts("p1", ["scheduled"])).toHaveLength(0);
  expect((await listPosts("p1", ["published"])).map((p) => p.metrics.views)).toEqual([42]);
});

test("editing changes words and time", async () => {
  const d = await draft();
  await sendDraft(d, { mode: "queue" });
  const dueAt = Date.now() + 86_400_000;
  const [post] = await updateScheduled(d.id, { caption: "better words", dueAt });
  expect([post.caption, post.dueAt]).toEqual(["better words", dueAt]);
});

test("a full queue and an over-long post are stopped before Buffer is called", async () => {
  await expect(sendDraft(await draft({ caption: "é".repeat(251) }), { mode: "queue" })).rejects.toThrow("too long");
  for (let i = 0; i < 10; i++) await sendDraft(await draft(), { mode: "queue" });
  await expect(sendDraft(await draft(), { mode: "queue" })).rejects.toThrow("full");
  expect(fake.state.creates).toBe(10);
});

test("a refused key is remembered, and nothing is lost", async () => {
  fake.state.trouble = "unauthorized";
  await expect(sendDraft(await draft(), { mode: "queue" })).rejects.toThrow("API key");
  expect((await getConnection()).state).toBe("key-rejected");
  expect(await listDrafts("p1")).toHaveLength(1);
  fake.state.trouble = "none";
  await syncPosts({ force: true });
  expect((await getConnection()).state).toBe("connected");
});
