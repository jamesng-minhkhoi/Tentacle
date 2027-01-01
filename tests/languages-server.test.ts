import { afterAll, beforeAll, expect, mock, test } from "bun:test";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createClient } from "@libsql/client";
import { migrations } from "@/server/db/schema";
import { startFakeBuffer } from "./fake-buffer";

mock.module("server-only", () => ({}));

const dir = mkdtempSync(join(tmpdir(), "tentacle-lang-srv-"));
const fake = startFakeBuffer();
const prev = { dir: process.env.TENTACLE_DATA_DIR, url: process.env.TENTACLE_FAKE_BUFFER_URL, bin: process.env.TENTACLE_CLAUDE_BIN };
const restore = (k: string, v: string | undefined) => { if (v === undefined) delete process.env[k]; else process.env[k] = v; };
const png = Buffer.concat([Buffer.from("89504e470d0a1a0a0000000d494844520000000200000002", "hex"), Buffer.alloc(40)]);
const fakeClaude = join(dir, "fake-claude.sh");

// Seed database at schema version 10 (previous schema).
const seed = createClient({ url: pathToFileURL(join(dir, "tentacle.db")).href });
for (let i = 0; i < 10; i++) await seed.batch([...migrations[i], `PRAGMA user_version = ${i + 1}`], "write");
await seed.execute({ sql: "INSERT INTO product (id, slug, name, folder_path, site_url, repo_url, areas, icon, created_at) VALUES (?,?,?,?,?,?,?,?,?)", args: ["p1", "pet", "Pet", dir, "https://apps.apple.com/app/pet/id555", null, '["posts"]', null, 1] });
await seed.execute({ sql: "INSERT INTO memory_item (id, product_id, part, channel, text, evidence, created_at) VALUES (?,?,?,?,?,?,?)", args: ["starter:p1:threads:evening", "p1", "rule", "threads", "Post between 6 and 9 pm", "1.3× a normal post", 1] });
await seed.execute({ sql: "INSERT INTO post (id, group_id, product_id, channel_id, title, caption, media, format_name, state, buffer_post_id, due_at, sent_at, error, url, metrics, metrics_at, created_at, more, joined) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", args: ["old-vi", "g1", "p1", "ch-threads", "t", "Hôm nay mình làm được tính năng mới", "[]", null, "published", null, null, Date.now() - 1000, null, null, '{"views":120}', Date.now(), 1, "[]", 0] });
await seed.execute({ sql: "INSERT INTO post (id, group_id, product_id, channel_id, title, caption, media, format_name, state, buffer_post_id, due_at, sent_at, error, url, metrics, metrics_at, created_at, more, joined) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", args: ["old-en", "g2", "p1", "ch-threads", "t", "Shipped a small fix today", "[]", null, "published", null, null, Date.now() - 1000, null, null, '{"views":80}', Date.now(), 1, "[]", 0] });
seed.close();

process.env.TENTACLE_DATA_DIR = dir;
process.env.TENTACLE_FAKE_BUFFER_URL = fake.url;
const { all, run } = await import("@/server/db");
const { getAsset, listAssets, listMemory, saveAsset, saveMemory } = await import("@/server/db/create");
const { getDraft, getPost } = await import("@/server/db/posts");
const { assignChannel, getProduct } = await import("@/server/db/products");
const { connectBuffer } = await import("@/server/connections");
const { addAssetVersion, listVersions, readImageLanguage, relabelAssetVersion, removeAssetVersion, setPictureRemoved, undoAddAssetVersion, undoRelabelAssetVersion, undoRemoveAssetVersion } = await import("@/server/assets");
const { writeDraft } = await import("@/server/drafts");
const { writeFormatExample } = await import("@/server/formats");
const { readTimes, sendDraft, undoSend } = await import("@/server/posts");
const { addProductLanguage, changeDetail, removeProductLanguage, selectProductLanguage } = await import("@/server/products");
const { prepareBatch, sendBatch } = await import("@/server/batches");

beforeAll(async () => {
  await connectBuffer("stand-in-key-123");
  await assignChannel("ch-threads", "p1");
  writeFileSync(join(dir, "one.png"), png);
});
afterAll(() => {
  fake.stop();
  restore("TENTACLE_DATA_DIR", prev.dir);
  restore("TENTACLE_FAKE_BUFFER_URL", prev.url);
  restore("TENTACLE_CLAUDE_BIN", prev.bin);
  rmSync(dir, { recursive: true, force: true });
});

async function cli(...args: string[]) {
  const child = Bun.spawn([process.execPath, "--conditions", "react-server", "src/cli/main.ts", ...args, "--json"], { env: { ...process.env, TENTACLE_CWD: dir }, stdout: "pipe", stderr: "ignore" });
  const text = await new Response(child.stdout).text();
  return { code: await child.exited, body: JSON.parse(text) as { ok: boolean; error: string; data: Record<string, unknown> } };
}

test("migration upgrades schema 10 db, backfills clear post languages only, sets evening starter hours", async () => {
  expect((await getPost("old-vi"))?.language).toBe("vi");
  expect((await getPost("old-en"))?.language).toBeNull();
  const evening = (await listMemory("p1")).find((m) => m.id === "starter:p1:threads:evening");
  expect(evening?.hours).toEqual({ from: "18:00", to: "21:00", zone: null });
  expect((await getProduct("p1"))?.languages).toEqual(["en"]);
});

test("product languages and appleCampaign validate properly", async () => {
  expect(await addProductLanguage("p1", "vi")).toEqual(["en", "vi"]);
  expect(await selectProductLanguage("p1", "vi")).toBe("vi");
  await expect(removeProductLanguage("p1", "zz-invalid")).rejects.toThrow("isn't a language code");
  await expect(selectProductLanguage("p1", "ja")).rejects.toThrow("Add ja first");
  expect(await removeProductLanguage("p1", "vi")).toEqual({ languages: ["en"], current: "en" });
  await expect(removeProductLanguage("p1", "en")).rejects.toThrow("Keep at least one");
  await expect(changeDetail("p1", "appleCampaign", "abc")).rejects.toThrow("digits only");
  expect((await changeDetail("p1", "appleCampaign", "42001")).after).toBe("42001");
});

test("draft tags store link on save, carries language/format/hook through send, undo and batch fingerprint", async () => {
  const draft = await writeDraft({
    id: null, productId: "p1", channelIds: ["ch-threads"], joined: [],
    language: "vi", formatName: "Thread with a list", hook: "A plain line",
    parts: [{ text: "Try https://apps.apple.com/app/pet/id555 and https://apps.apple.com/app/other/id999", media: [] }],
  });
  expect(draft.caption).toContain("pt=42001&ct=threads-thread-with-a-list-vi&mt=8");
  expect(draft.caption).toContain("id999");
  expect(draft.caption).not.toMatch(/id999\?pt=/);
  expect(draft).toMatchObject({ language: "vi", formatName: "Thread with a list", hook: "A plain line" });

  const product = (await getProduct("p1"))!;
  const batch = await prepareBatch(product, [{ draftId: draft.id, dueAt: Date.now() + 3_600_000 * 48 }]);
  await writeDraft({ id: draft.id, productId: "p1", parts: [{ text: draft.caption, media: [] }], channelIds: ["ch-threads"], joined: [], hook: "Different hook" });
  await expect(sendBatch(batch.id)).rejects.toThrow("changed after this list was made");

  const [sent] = await sendDraft((await getDraft(draft.id))!, { mode: "schedule", dueAt: Date.now() + 3_600_000 * 50 });
  expect(sent).toMatchObject({ language: "vi", formatName: "Thread with a list", hook: "Different hook" });
  const undone = await undoSend(sent.groupId);
  expect(undone).toMatchObject({ language: "vi", formatName: "Thread with a list", hook: "Different hook" });
});

test("readTimes applies most specific hours rule and falls back to 30m into window", async () => {
  await saveMemory({ id: "r-vi-hours", productId: "p1", part: "rule", channel: "threads", languages: ["vi"], hours: { from: "03:00", to: "04:00", zone: "Asia/Ho_Chi_Minh" }, text: "Late test", evidence: "", createdAt: 99 });
  const res = await readTimes(["ch-threads"], null, { language: "vi" });
  expect(res.readerZone).toBe("Asia/Ho_Chi_Minh");
  expect(res.free.length).toBeGreaterThan(0);
  const firstHour = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Ho_Chi_Minh", hourCycle: "h23", hour: "numeric", minute: "numeric" }).format(res.free[0]);
  expect(firstHour).toBe("03:30");
});

test("asset versions add, replace with undo, relabel, remove root promotes sibling, hide all", async () => {
  const media = await import("@/server/media");
  const baseFile = await media.saveMedia(png);
  await saveAsset({ id: "root-img", productId: "p1", kind: "screenshot", name: "Home", file: baseFile.file, mime: baseFile.mime, width: 2, height: 2, text: null, source: "upload", usedCount: 0, language: "en", versionOf: null, createdAt: 1 });
  const added = await addAssetVersion("root-img", "home-vi.png", png, "vi");
  expect((await listVersions("root-img")).map((a) => a.language)).toEqual(["en", "vi"]);
  const replaced = await addAssetVersion("root-img", "home-vi-2.png", png, "vi");
  expect(replaced.replacedId).toBe(added.asset.id);
  await undoAddAssetVersion(replaced.asset.id, replaced.replacedId, replaced.previousRootId);
  expect((await listVersions("root-img")).map((a) => a.id)).toEqual(["root-img", added.asset.id]);
  const removed = await removeAssetVersion("root-img");
  expect(removed.promotedId).toBe(added.asset.id);
  expect((await getAsset(added.asset.id))?.versionOf).toBeNull();
  await undoRemoveAssetVersion(removed);
  expect((await getAsset(added.asset.id))?.versionOf).toBe("root-img");
  const relabeled = await relabelAssetVersion(added.asset.id, "ja");
  expect(relabeled.asset.language).toBe("ja");
  // An earlier individually hidden version can have the same or newer clock value.
  await run("UPDATE asset SET removed_at=? WHERE id=?", [Date.now() + 10_000, replaced.asset.id]);
  const hidden = await setPictureRemoved("root-img", true);
  expect(hidden.length).toBeGreaterThanOrEqual(2);
  expect((await listAssets("p1")).filter((a) => a.id === "root-img" || a.id === added.asset.id)).toHaveLength(0);
  await setPictureRemoved("root-img", false);
  // The version that was replaced and undone earlier stays hidden.
  expect((await listVersions("root-img")).map((a) => a.id)).toEqual(["root-img", added.asset.id]);
  const swapped = await relabelAssetVersion(added.asset.id, "en");
  expect(swapped.replacedId).toBe("root-img");
  await undoRelabelAssetVersion(added.asset.id, swapped.previousLanguage, swapped.replacedId);
  expect((await listVersions("root-img")).map((a) => [a.id, a.language])).toEqual([["root-img", "en"], [added.asset.id, "ja"]]);
});

test("agent image language reading and format example keep tools off and blanks blank", async () => {
  writeFileSync(fakeClaude, `#!/bin/sh
if echo "$*" | grep -q "stream-json"; then
  case "$*" in *"--output-format stream-json --verbose"*) ;; *) echo 'Error: --input-format=stream-json requires output-format=stream-json.' >&2; exit 1;; esac
  echo '{"type":"system","subtype":"init"}'
  echo '{"type":"result","structured_output":{"language":"ja","sure":true}}'
else
  echo '{"structured_output":{"parts":[{"id":"Part 1","example":"最初の行"},{"id":"Part 2","example":"SHOULD NOT FILL"}]}}'
fi
`);
  chmodSync(fakeClaude, 0o755);
  process.env.TENTACLE_CLAUDE_BIN = fakeClaude;
  expect(await readImageLanguage(png, "image/png")).toEqual({ language: "ja", uncertain: false });
  const { saveFormat } = await import("@/server/db/create");
  await saveFormat({ id: "fmt-ex", name: "Test", type: "thread", channel: "threads", example: "Hello", why: "w", hasImage: false, source: "custom", createdAt: 1, parts: [{ id: "Part 1", place: "Part 1", label: "First", hint: "", example: "Hello" }, { id: "Part 2", place: "Part 2", label: "Blank", hint: "", example: "" }] });
  const updated = await writeFormatExample("fmt-ex", "ja");
  expect(updated.examples?.ja).toEqual({ "Part 1": "最初の行", "Part 2": "" });
});

test("cli supports languages, draft metadata, batch warnings and results --by", async () => {
  const langs = await cli("languages", "pet", "--add", "ja", "--use", "ja");
  expect(langs.code).toBe(0);
  expect(langs.body.data).toEqual({ languages: ["en", "ja"], current: "ja" });
  const added = await cli("draft", "add", "pet", "--text", "日本語テスト", "--language", "ja", "--format", "One question", "--hook", "Plain", "--image", "one.png");
  expect(added.code).toBe(0);
  const draft = added.body.data.draft as { id: string; language: string; format: string; hook: string };
  expect(draft).toMatchObject({ language: "ja", format: "One question", hook: "Plain" });
  const saved = await getDraft(draft.id);
  await saveAsset({ id: "pic-en", productId: "p1", kind: "screenshot", name: "Hero", file: saved!.media[0].file, mime: "image/png", width: 2, height: 2, text: null, source: "upload", usedCount: 0, language: "en", versionOf: null, createdAt: 1 });
  const prep = await cli("batch", "prepare", "pet", draft.id);
  expect(prep.code).toBe(0);
  const posts = prep.body.data.posts as { language: string; warnings: string[] }[];
  expect(posts[0].language).toBe("ja");
  expect(posts[0].warnings[0]).toContain("no Japanese version");
  const compared = await cli("results", "pet", "--by", "language");
  expect(compared.code).toBe(0);
  expect(JSON.stringify(compared.body.data)).toContain("too few to compare");
  expect((await all("SELECT language FROM draft WHERE id = ?", [draft.id]))[0]?.language).toBe("ja");
}, 30_000);
