import { afterAll, beforeAll, beforeEach, expect, mock, test } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { installCommand } from "../scripts/deploy/command";
import { startFakeBuffer } from "./fake-buffer";

mock.module("server-only", () => ({}));
const { connectBuffer, getConnection } = await import("@/server/connections");
const { run } = await import("@/server/db");
const { listDrafts, listPosts } = await import("@/server/db/posts");
const { assignChannel, saveProduct } = await import("@/server/db/products");
const { withLock } = await import("@/server/lock");
const { sendDraft, syncPosts } = await import("@/server/posts");

const dir = mkdtempSync(join(tmpdir(), "tentacle-command-"));
const fake = startFakeBuffer();
const before = { dir: process.env.TENTACLE_DATA_DIR, url: process.env.TENTACLE_FAKE_BUFFER_URL };
const restore = (name: string, value: string | undefined) => { if (value === undefined) delete process.env[name]; else process.env[name] = value; };
const png = Buffer.concat([Buffer.from("89504e470d0a1a0a0000000d494844520000000200000002", "hex"), Buffer.alloc(40)]);

beforeAll(async () => {
  process.env.TENTACLE_DATA_DIR = dir; process.env.TENTACLE_FAKE_BUFFER_URL = fake.url;
  await saveProduct({ id: "p", slug: "pet", name: "Pet App", folderPath: dir, siteUrl: null, repoUrl: null, modules: ["posts"], icon: null, createdAt: 1 });
  await connectBuffer("stand-in-key-123");
  for (const id of ["ch-threads", "ch-x", "ch-linkedin"]) await assignChannel(id, "p");
  writeFileSync(join(dir, "one.png"), png);
});
beforeEach(async () => {
  fake.state.trouble = "none"; fake.state.posts = [];
  await run("DELETE FROM draft"); await run("DELETE FROM post"); await run("DELETE FROM batch");
});
afterAll(() => { fake.stop(); restore("TENTACLE_DATA_DIR", before.dir); restore("TENTACLE_FAKE_BUFFER_URL", before.url); rmSync(dir, { recursive: true, force: true }); });

type Answer = { ok: boolean; error: string; data: { id: string; confirmed: number; draft: { id: string; notReady: string | null; parts: { text: string; media: unknown[] }[] }; ids: string[]; posts: { undone: boolean; at: string; outcome: { state: string; problems: string[] } }[] } };
/** A real, separate process, the way Claude runs it. */
async function cli(...args: string[]): Promise<Answer> {
  const child = Bun.spawn([process.execPath, "--conditions", "react-server", "src/cli/main.ts", ...args, "--json"], {
    env: { ...process.env, TENTACLE_CWD: dir }, stdout: "pipe", stderr: "ignore" });
  const [text, code] = [await new Response(child.stdout).text(), await child.exited];
  const answer = JSON.parse(text) as Answer;
  expect(code).toBe(answer.ok ? 0 : 1);
  return answer;
}
const add = async (text: string, ...more: string[]) => (await cli("draft", "add", "pet", "--text", text, ...more)).data.draft;
const pad = (n: number) => String(n).padStart(2, "0");
const inDays = (days: number, hour = 9) => { const d = new Date(Date.now() + days * 86_400_000); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(hour)}:07`; };

test("a draft is added, changed, removed and brought back", async () => {
  const draft = await add("one\n---\ntwo [your number here]", "--image", "2:one.png");
  expect(draft.parts.map((p) => [p.text, p.media.length])).toEqual([["one", 0], ["two [your number here]", 1]]);
  expect(draft.notReady).toBe("Fill in [your number here] first.");
  expect((await cli("draft", "edit", "pet", draft.id.slice(0, 8), "--text", "only one")).error).toContain("has a picture");
  const changed = (await cli("draft", "edit", "pet", draft.id, "--text", "one\n---\ntwo 5")).data.draft;
  expect(changed.parts[1]).toMatchObject({ text: "two 5", media: [{ mime: "image/png" }] });
  expect(changed.notReady).toBeNull();
  await cli("draft", "remove", "pet", draft.id);
  expect(await listDrafts("p")).toHaveLength(0);
  await cli("draft", "remove", "pet", draft.id, "--undo");
  expect(await listDrafts("p")).toHaveLength(1);
}, 30_000);

test("knowledge is added, changed, removed and brought back", async () => {
  const [id] = (await cli("knowledge", "add", "pet", "--topic", "features", "--text", "It has a timeline")).data.ids;
  expect((await cli("knowledge", "add", "pet", "--topic", "nope", "--text", "x")).error).toContain("Topics: about, features");
  await cli("knowledge", "edit", "pet", id, "--text", "It has a dated timeline");
  await cli("knowledge", "remove", "pet", id);
  expect((await cli("knowledge", "edit", "pet", id, "--text", "x")).error).toContain("No line has the ID");
  await cli("knowledge", "remove", "pet", id, "--undo");
  expect(JSON.stringify(await cli("knowledge", "pet"))).toContain("It has a dated timeline");
}, 30_000);

test("a list sends its exact posts once, even when two processes try together", async () => {
  const [a, b] = [await add("first"), await add("second", "--channel", "x")];
  const list = (await cli("batch", "prepare", "pet", `${a.id}@${inDays(2)}`, b.id)).data;
  expect(fake.state.posts).toHaveLength(0);
  const answers = await Promise.all([cli("batch", "send", list.id), cli("batch", "send", list.id)]);
  expect(answers.filter((r) => r.ok)).toHaveLength(1);
  expect(fake.state.posts.map((p) => p.text).sort()).toEqual(["first", "second"]);
  expect((await cli("batch", "send", list.id)).error).toBe("This list was already sent. A list goes out only once.");
  expect((await cli("batch", "undo", list.id)).data.posts.map((p) => p.undone)).toEqual([true, true]);
  expect(fake.state.posts).toHaveLength(0);
  expect(await listDrafts("p")).toHaveLength(2);
  expect((await cli("batch", "send", list.id)).ok).toBe(false);
}, 30_000);

test("any change to words, pictures or channels stops the whole list", async () => {
  const [a, b] = [await add("first", "--image", "one.png"), await add("second")];
  const prepare = async () => (await cli("batch", "prepare", "pet", a.id, b.id)).data.id;
  let id = await prepare();
  await cli("draft", "edit", "pet", b.id, "--text", "second!");
  expect((await cli("batch", "send", id)).error).toContain("“second” changed");
  id = await prepare();
  await cli("draft", "edit", "pet", b.id, "--channel", "x");
  expect((await cli("batch", "send", id)).error).toContain("changed after this list was made");
  id = await prepare();
  const [draft] = (await listDrafts("p")).filter((d) => d.id === a.id);
  writeFileSync(join(dir, "media", draft.media[0].file), Buffer.concat([png, Buffer.from("x")]));
  expect((await cli("batch", "send", id)).error).toContain("“first” changed");
  expect(fake.state.posts).toHaveLength(0);
}, 30_000);

test("an old list, a passed time and a removed draft are refused", async () => {
  const a = await add("first");
  const id = (await cli("batch", "prepare", "pet", `${a.id}@${inDays(9)}`)).data.id;
  await run("UPDATE batch SET created_at = ? WHERE id = ?", [Date.now() - 8 * 86_400_000, id]);
  expect((await cli("batch", "send", id)).error).toContain("more than 7 days old");
  expect((await cli("batch", "prepare", "pet", `${a.id}@2020-01-01T09:00`)).error).toContain("hasn't passed yet");
  expect((await cli("batch", "prepare", "pet", `${a.id}@2027-02-30T09:00`)).error).toContain("isn't a time");
  const next = (await cli("batch", "prepare", "pet", a.id)).data.id;
  await cli("draft", "remove", "pet", a.id);
  expect((await cli("batch", "send", next)).error).toBe("This draft was removed or already sent.");
  expect(fake.state.posts).toHaveLength(0);
}, 30_000);

test("a list never goes over the queue's limit, and two posts never share a time", async () => {
  const drafts = [];
  for (let i = 0; i < 11; i++) drafts.push(await add(`post ${i}`));
  expect((await cli("batch", "prepare", "pet", ...drafts.map((d) => d.id))).error).toContain("is full");
  const at = inDays(3);
  expect((await cli("batch", "prepare", "pet", `${drafts[0].id}@${at}`, `${drafts[1].id}@${at}`)).error).toContain("That time is taken");
}, 30_000);

test("undo never takes back a post that was sent again some other way", async () => {
  const a = await add("first");
  const id = (await cli("batch", "prepare", "pet", a.id)).data.id;
  await cli("batch", "send", id);
  await cli("batch", "undo", id);
  const [draft] = await listDrafts("p");
  await sendDraft(draft, { mode: "queue" });
  expect((await cli("batch", "undo", id)).data.posts[0].undone).toBe(false);
  expect(fake.state.posts).toHaveLength(1);
}, 30_000);

test("the app and the command can send the same draft together, and it goes out once", async () => {
  const a = await add("first");
  const id = (await cli("batch", "prepare", "pet", a.id)).data.id;
  const [draft] = await listDrafts("p");
  const [, sent] = await Promise.allSettled([cli("batch", "send", id), Bun.sleep(150).then(() => sendDraft(draft, { mode: "queue" }))]);
  expect(fake.state.posts).toHaveLength(1);
  expect((await listPosts("p", ["scheduled"])).length).toBe(1);
  expect(["fulfilled", "rejected"]).toContain(sent.status);
}, 30_000);

test("when Buffer stops answering, the rest of the list stays in Drafts", async () => {
  const [a, b] = [await add("first"), await add("second")];
  const id = (await cli("batch", "prepare", "pet", a.id, b.id)).data.id;
  fake.state.trouble = "rate-limit";
  const answer = await cli("batch", "send", id);
  expect(answer.data.confirmed).toBe(0);
  expect(answer.data.posts[1].outcome.problems[0]).toContain("Buffer stopped answering");
  expect(await listDrafts("p")).toHaveLength(2);
}, 30_000);

test("a post Buffer hasn't confirmed is never reported as sent", async () => {
  const a = await add("first");
  const id = (await cli("batch", "prepare", "pet", a.id)).data.id;
  fake.state.trouble = "lose-answer";
  const sent = (await cli("batch", "send", id)).data;
  expect([sent.confirmed, sent.posts[0].outcome.state]).toEqual([0, "not-known"]);
  fake.state.trouble = "none";
  await cli("queue", "pet", "--refresh");
  expect((await cli("batch", "show", id)).data.posts[0].outcome.state).toBe("in-buffer");
  expect(fake.state.posts).toHaveLength(1);
}, 30_000);

test("a newer list with the same draft retires the older one, and leaves others alone", async () => {
  const [a, b] = [await add("first"), await add("second")];
  const list = async (...picks: string[]) => (await cli("batch", "prepare", "pet", ...picks)).data.id;
  const [old, other] = [await list(`${a.id}@${inDays(2)}`), await list(`${b.id}@${inDays(4)}`)];
  const next = await list(`${a.id}@${inDays(3)}`);
  expect((await cli("batch", "send", old)).error).toContain(`A newer list, ${next}, replaced this one`);
  expect(fake.state.posts).toHaveLength(0);
  expect((await cli("batch", "send", next)).data.confirmed).toBe(1);
  expect((await cli("batch", "send", other)).data.confirmed).toBe(1);
}, 30_000);

test("a lock keeps others out, waits when asked, and outlives a crash only briefly", async () => {
  const busy = "busy";
  let release = () => {};
  const held = withLock("k", () => new Promise<void>((done) => { release = done; }), { busy });
  await Bun.sleep(20);
  await expect(withLock("k", async () => 1, { busy })).rejects.toThrow("busy");
  const waiting = withLock("k", async () => 2, { busy, wait: 2_000 });
  release(); await held;
  expect(await waiting).toBe(2);
  await run("INSERT INTO lock VALUES('k','crashed',?)", [Date.now() - 1]);
  expect(await withLock("k", async () => 3, { busy })).toBe(3);
});

test("one unreadable answer from Buffer is asked again, and a lasting one is reported, then clears", async () => {
  fake.state.trouble = "error-page-once";
  expect((await syncPosts({ force: true })).error).toBeNull();
  expect((await getConnection()).state).toBe("connected");
  fake.state.trouble = "error-page";
  expect((await syncPosts({ force: true })).error).toContain("Buffer had a problem on its side");
  expect((await getConnection()).state).toBe("offline");
  fake.state.trouble = "none";
  await syncPosts({ force: true });
  expect((await getConnection()).state).toBe("connected");
});

test("a new post is never sent twice after an unreadable answer", async () => {
  const a = await add("first");
  const [draft] = await listDrafts("p");
  fake.state.trouble = "lose-answer";
  const creates = fake.state.creates;
  const [post] = await sendDraft(draft, { mode: "queue" });
  expect(post).toMatchObject({ groupId: a.id, state: "sending" });
  expect(fake.state.creates).toBe(creates + 1);
});

test("deploy installs the command and leaves someone else's alone", () => {
  const bin = join(dir, "bin");
  const path = installCommand(bin, "/opt/bun", "/Users/me/Application Support/it's/current");
  expect(statSync(path).mode & 0o111).not.toBe(0);
  expect(readFileSync(path, "utf8")).toContain("cd '/Users/me/Application Support/it'\\''s/current'");
  const other = join(dir, "other");
  mkdirSync(other);
  writeFileSync(join(other, "tentacle"), "#!/bin/sh\necho mine\n");
  expect(() => installCommand(other, "/opt/bun", "/x")).toThrow("belongs to something else");
});

test("without a test folder, only the deployed copy may run", async () => {
  const env = { ...process.env }; delete env.TENTACLE_DATA_DIR;
  const child = Bun.spawn([process.execPath, "--conditions", "react-server", "src/cli/main.ts", "drafts", "pet"], { env, stdout: "ignore", stderr: "pipe" });
  expect(await new Response(child.stderr).text()).toContain("Use the installed tentacle command");
});
