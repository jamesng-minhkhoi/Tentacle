import { afterAll, expect, mock, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createClient } from "@libsql/client";
import { checkChannelForPart, parseChannel } from "@/lib/channels";
import { normalizeSubreddit, placeStatsFor } from "@/lib/starter-writing";
import type { Product } from "@/lib/types";
import { migrations } from "@/server/db/schema";

mock.module("server-only", () => ({}));
mock.module("next/headers", () => ({ headers: async () => new Headers({ host: "127.0.0.1:3000", origin: "http://127.0.0.1:3000" }) }));
mock.module("next/cache", () => ({ revalidatePath: () => undefined }));

const dataDir = mkdtempSync(join(tmpdir(), "tentacle-channels-"));
const previousDir = process.env.TENTACLE_DATA_DIR;

// Seed a database at schema version 5 (before migration #6).
const seed = createClient({ url: pathToFileURL(join(dataDir, "tentacle.db")).href });
for (let i = 0; i < 5; i++) {
  await seed.batch([...migrations[i], `PRAGMA user_version = ${i + 1}`], "write");
}
await seed.execute({
  sql: "INSERT INTO product (id, slug, name, folder_path, site_url, repo_url, areas, icon, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
  args: ["p1", "petio", "Petio", dataDir, null, null, JSON.stringify(["posts"]), null, 1],
});
const rows: Array<[string, string, string, string, string, number, number | null]> = [
  ["m1", "p1", "taste", "Never use: game-changer, seamless", "You added this", 1, null],
  ["m2", "p1", "taste", "Sounds like a calm friend", "You added this", 2, null],
  ["m3", "p1", "taste", "Never invent a user number", "You added this", 3, null],
  ["m4", "p1", "taste", "One noticing per post", "You added this", 4, null],
  ["m5", "p1", "taste", "Removed taste rule", "You added this", 5, 999],
  ["m6", "p1", "pick", "Picked hook line", "Remix", 6, null],
  ["m7", "p1", "pass", "Passed line", "Remix", 7, null],
  ["m8", "p1", "context", "Not released: guest mode", "You added this", 8, null],
  ["m9", "p1", "context", "Does not diagnose. Never say a pet is fine", "You added this", 9, null],
  ["m10", "p1", "context", "Stores vet PDFs", "You added this", 10, null],
];
for (const args of rows) {
  await seed.execute({
    sql: "INSERT INTO memory_item (id, product_id, part, text, evidence, created_at, removed_at) VALUES (?,?,?,?,?,?,?)",
    args,
  });
}
await seed.execute({
  sql: "INSERT INTO format (id, name, type, example, why, has_image, source, created_at) VALUES (?,?,?,?,?,?,?,?)",
  args: ["f1", "Old format", "question", "what do you use?", "Worth a test", 0, "starter", 1],
});
await seed.execute({
  sql: "INSERT INTO remix_session (id, product_id, format_id, asset_id, rounds, learned, draft_id, created_at, updated_at, brief) VALUES (?,?,?,?,?,?,?,?,?,?)",
  args: ["r1", "p1", "f1", null, "[]", JSON.stringify([{ part: "taste", text: "Short lines", evidence: "from round 1" }, { part: "context", text: "Pet app", evidence: "from round 1" }]), null, 1, 1, '{"story":null,"answers":{},"facts":[],"kept":null}'],
});
seed.close();

process.env.TENTACLE_DATA_DIR = dataDir;
const { all } = await import("@/server/db");
const { getFormat, getRemix, listMemory } = await import("@/server/db/create");
const { saveProduct } = await import("@/server/db/products");
const { ensureStarterWriting } = await import("@/server/memory");
const { addMemory, addMemoryToChannels, copyFromThreads, setMemoriesAndFormatsRemoved } = await import("@/features/memory/actions");

afterAll(() => {
  rmSync(dataDir, { recursive: true, force: true });
  if (previousDir === undefined) delete process.env.TENTACLE_DATA_DIR;
  else process.env.TENTACLE_DATA_DIR = previousDir;
});

test("migration converts existing taste, pick, pass and context rows, including removed ones", async () => {
  const raw = await all("SELECT id, part, channel, removed_at FROM memory_item WHERE product_id = 'p1' ORDER BY created_at");
  const byId = Object.fromEntries(raw.map((r) => [String(r.id), { part: String(r.part), channel: r.channel === null ? null : String(r.channel) }]));
  expect(byId.m1).toEqual({ part: "voice", channel: null });
  expect(byId.m2).toEqual({ part: "voice", channel: null });
  expect(byId.m3).toEqual({ part: "never", channel: null });
  expect(byId.m4).toEqual({ part: "rule", channel: "threads" });
  expect(byId.m5).toEqual({ part: "rule", channel: "threads" });
  expect(byId.m6).toEqual({ part: "hook", channel: "threads" });
  expect(byId.m7).toEqual({ part: "pass", channel: null });
  expect(byId.m8).toEqual({ part: "never", channel: null });
  expect(byId.m9).toEqual({ part: "never", channel: null });
  expect(byId.m10).toEqual({ part: "context", channel: null });

  const listed = await listMemory("p1");
  expect(listed.some((m) => m.id === "m7")).toBe(false);
  expect((await getFormat("f1"))?.channel).toBe("threads");
  expect((await getRemix("r1"))?.learned.map((l) => l.part)).toEqual(["rule", "context"]);
});

test("starters are added once, and edited or removed starters stay that way", async () => {
  const product: Product = { id: "p2", slug: "demo", name: "Demo", folderPath: dataDir, siteUrl: null, repoUrl: null, modules: ["posts"], icon: null, createdAt: 1 };
  await saveProduct(product);
  await ensureStarterWriting("p2", "Demo");
  const first = await listMemory("p2");
  expect(first.filter((m) => m.part === "hook" && m.channel === "threads")).toHaveLength(4);
  expect(first.filter((m) => m.part === "hook" && m.channel === "reddit")).toHaveLength(3);
  expect(first.filter((m) => m.part === "hook" && m.channel === "reddit")[0].text).toBe("A real question about the problem Demo solves");
  expect(first.filter((m) => m.part === "rule" && m.channel === "reddit")).toHaveLength(3);
  expect(first.filter((m) => m.part === "place" && m.channel === "reddit")).toHaveLength(3);

  expect(placeStatsFor("r/iosapps")).toEqual({ goodScore: 20, removedPct: 50 });
  expect(placeStatsFor("r/ProductivityApps")).toEqual({ goodScore: 6, removedPct: 18 });
  expect(placeStatsFor("r/buildinpublic")).toEqual({ goodScore: 4, removedPct: 11 });
  expect(placeStatsFor("r/cats")).toBeNull();

  const edited = first.find((m) => m.id === "starter:p2:threads:wrong-plainly")!;
  const removed = first.find((m) => m.id === "starter:p2:threads:real-number")!;
  const { saveMemory, setMemoryRemoved } = await import("@/server/db/create");
  await saveMemory({ ...edited, text: "Edited starter" });
  await setMemoryRemoved(removed.id, true);

  await ensureStarterWriting("p2", "Demo");
  const second = await listMemory("p2");
  expect(second.find((m) => m.id === edited.id)?.text).toBe("Edited starter");
  expect(second.some((m) => m.id === removed.id)).toBe(false);
});

test("actions enforce channel rules, support multi-channel adds and copy from Threads with Undo", async () => {
  expect(parseChannel("reddit")).toBe("reddit");
  expect(parseChannel("unknown")).toBe("threads");
  expect(parseChannel(undefined)).toBe("threads");
  expect(checkChannelForPart("rule", null).ok).toBe(false);
  expect(checkChannelForPart("context", "threads").ok).toBe(false);
  expect(normalizeSubreddit("cats")).toBe("r/cats");
  expect(normalizeSubreddit("r/ProductivityApps")).toBe("r/ProductivityApps");
  expect(normalizeSubreddit("bad name!")).toBeNull();

  expect((await addMemory("p1", "rule", "No links", null)).ok).toBe(false);
  expect((await addMemory("p1", "hook", "Plain opener", null)).ok).toBe(false);
  expect((await addMemory("p1", "place", "r/cats", null)).ok).toBe(false);
  expect((await addMemory("p1", "context", "Local app", "threads")).ok).toBe(false);
  expect((await addMemory("p1", "never", "No hype", "reddit")).ok).toBe(false);
  expect((await addMemory("p1", "voice", "Short lines", "x")).ok).toBe(false);

  const multi = await addMemoryToChannels("p1", "rule", "No links in the first post", ["threads", "linkedin"]);
  expect(multi.ok && multi.data).toHaveLength(2);

  const place = await addMemory("p1", "place", "cats", "reddit");
  expect(place.ok).toBe(true);
  if (place.ok) {
    expect((await listMemory("p1")).find((m) => m.id === place.data)?.text).toBe("r/cats");
  }

  const copied = await copyFromThreads("p2", "linkedin");
  expect(copied.ok).toBe(true);
  if (copied.ok) {
    expect(copied.data.formatIds.length).toBeGreaterThan(0);
    expect(copied.data.memoryIds.length).toBeGreaterThan(0);
    const linked = (await listMemory("p2")).filter((m) => m.channel === "linkedin");
    expect(linked.every((m) => m.evidence === "From Threads, not tested on LinkedIn")).toBe(true);
    const second = await copyFromThreads("p2", "linkedin");
    expect(second.ok).toBe(false);
    expect((await setMemoriesAndFormatsRemoved(copied.data.memoryIds, copied.data.formatIds, true)).ok).toBe(true);
    expect((await listMemory("p2")).filter((m) => m.channel === "linkedin")).toHaveLength(0);
  }
});
