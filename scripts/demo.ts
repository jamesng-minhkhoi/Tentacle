/**
 * Fills a throwaway folder with sample content and stands in for Buffer, so every screen can be seen without a key.
 *   TENTACLE_DATA_DIR=/some/empty/folder bun --conditions react-server scripts/demo.ts
 * Then, in another terminal, start the app with the same TENTACLE_DATA_DIR and TENTACLE_FAKE_BUFFER_URL=http://127.0.0.1:4999
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { MediaItem, MemoryPart } from "../src/lib/types";
import { startFakeBuffer } from "../tests/fake-buffer";

const dir = process.env.TENTACLE_DATA_DIR;
if (!dir || dir.startsWith(join(homedir(), "Library"))) throw new Error("Set TENTACLE_DATA_DIR to an empty folder, not your real data.");
if (existsSync(join(dir, "tentacle.db"))) throw new Error("That folder already has data. Use an empty one.");
const fake = startFakeBuffer(Number(process.env.PORT ?? 4999));
process.env.TENTACLE_FAKE_BUFFER_URL = fake.url;

const { connectBuffer } = await import("../src/server/connections");
const { assignChannel, saveProduct } = await import("../src/server/db/products");
const { insertPost, saveDraft } = await import("../src/server/db/posts");
const { saveAsset, saveMemory } = await import("../src/server/db/create");
const { saveMedia } = await import("../src/server/media");
const { channelSlots } = await import("../src/lib/slots");

const hour = 3_600_000;
const now = Date.now();
const imageDir = process.env.DEMO_IMAGES;
const images: MediaItem[] = [];
for (const name of imageDir ? readdirSync(imageDir).sort() : []) images.push(await saveMedia(readFileSync(join(imageDir ?? "", name))));
const media = (i: number) => (images.length ? [images[i % images.length]] : []);

const product = { siteUrl: "https://tentacle.example", repoUrl: null, modules: ["posts" as const, "website" as const, "mobile" as const, "development" as const, "revenue" as const], icon: null };
await saveProduct({ ...product, id: "p1", slug: "tentacle", name: "Tentacle", folderPath: process.cwd(), createdAt: 1 });
await saveProduct({ ...product, id: "p2", slug: "side-project", name: "Side project", folderPath: process.cwd(), createdAt: 2 });
await connectBuffer("stand-in-key-123");
for (const id of ["ch-threads", "ch-x"]) await assignChannel(id, "p1");

const numbers = (views?: number) => (views === undefined ? {} : { views, likes: Math.round(views / 24), replies: Math.round(views / 160), reposts: Math.round(views / 300) });
const threadOf = (first: string, rest: string[]) => (rest.length ? { thread: [first, ...rest].map((text) => ({ text })) } : null);
const toApi = (metrics: ReturnType<typeof numbers>) => (metrics.views === undefined ? null
  : [{ type: "views", value: metrics.views }, { type: "reactions", value: metrics.likes }, { type: "comments", value: metrics.replies }, { type: "reposts", value: metrics.reposts }]);

async function post(id: string, title: string, formatName: string, at: number, change: { channels?: string[]; image?: number; error?: string; views?: number; more?: string[] } = {}) {
  const sent = at < now;
  const { channels = ["ch-threads"], more: words = [] } = change;
  const more = words.map((text) => ({ text, media: [] }));
  for (const channelId of channels) {
    const state = change.error ? "failed" as const : sent ? "published" as const : "scheduled" as const;
    const metrics = numbers(change.views);
    const row = {
      id: `${id}-${channelId}`, groupId: id, productId: "p1", channelId, title, caption: title, media: change.image === undefined ? [] : media(change.image), more, joined: false, formatName, state,
      bufferPostId: `demo-${id}-${channelId}`, dueAt: at, sentAt: sent && !change.error ? at : null, error: change.error ?? null, url: null, metrics,
      metricsAt: change.views === undefined ? null : now, createdAt: at - 24 * hour,
    };
    await insertPost(row);
    const date = (t: number | null) => (t === null ? null : new Date(t).toISOString());
    fake.state.posts.push({
      id: row.bufferPostId, channelId, text: title, status: change.error ? "error" : sent ? "sent" : "scheduled", dueAt: date(at), sentAt: date(row.sentAt), createdAt: date(row.createdAt),
      externalLink: null, error: change.error ? { message: change.error } : null, assets: [], metricsUpdatedAt: date(row.metricsAt),
      metrics: toApi(metrics), metadata: threadOf(title, words),
    });
  }
}

const next = channelSlots({ timezone: "Europe/London", schedule: ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].map((day) => ({ day: day as "mon", times: ["09:00", "13:00", "18:00"], paused: false })) }, now, now + 72 * hour);
await post("q1", "I run 4 products alone", "Question", next[1], { image: 3 });
await post("q2", "4 tabs I closed forever", "Build in public", next[2], { image: 1, channels: ["ch-threads", "ch-x"] });
await post("q3", "me opening 9 dashboards to see if anyone used my app", "Confession", next[4]);
const list = ["1. yesterday’s likes\n2. your store page\n3. the thing you shipped this morning", "look when you can act on it."];
await post("q4", "check less. what can wait until Friday:", "Thread with a list", next[5], { more: list });
const names = ["Question", "Confession", "Build in public", "Screenshot", "Short opinion"];
const words = ["what 90 days of posting taught me", "unpopular opinion: you don’t need more features.", "building in public, week 1", "nobody tells you that the hard part starts the day after launch", "what tab do you open first in the morning?"];
for (let i = 0; i < 28; i++) await post(`s${i}`, words[i % words.length], names[(i * 3) % 5], now - (i * 25 + 5) * hour, { views: i === 0 ? undefined : 900 + ((i * 7919) % 6400), image: i % 2 ? undefined : i });
await post("f1", "I stopped paying for 6 tools", "Short opinion", now - 30 * hour, { error: "Threads didn't accept this post." });

const drafts: [string, string, number][] = [["4 tabs I closed forever", "Build in public", 2], ["wait, you can do that?", "Screenshot", 20], ["it’s 2am and I have one (1) user", "Confession", 50], ["i shipped something boring today and it’s the best thing i’ve made", "Short opinion", 70]];
for (const [i, [caption, formatName, ago]] of drafts.entries()) {
  await saveDraft({ id: `d${i}`, productId: "p1", title: caption, caption, media: i < 2 ? media(i + 4) : [], source: null, more: [], joined: [], channelIds: ["ch-threads"], formatName, remixId: null, createdAt: now - ago * hour, updatedAt: now - ago * hour });
}

await saveDraft({ id: "d9", productId: "p1", title: "this week I stopped checking", caption: "this week I stopped checking [what you stopped checking]. here’s what I noticed:", media: [], source: null, more: list.map((text) => ({ text, media: [] })), joined: [], channelIds: ["ch-threads"], formatName: "Thread with a list", remixId: null, createdAt: now - hour, updatedAt: now - hour });

const asset = { productId: "p1", mime: null, file: null, width: null, height: null, text: null, usedCount: 0 };
await saveAsset({ ...asset, id: "a1", kind: "quote", name: "A nice review", text: "this replaced four tabs for me", source: "You saved this", createdAt: now - 72 * hour });
await saveAsset({ ...asset, id: "a2", kind: "moment", name: "You shipped Remix", text: "You shipped Remix", source: "commit demo", createdAt: now - 26 * hour });
for (const [i, name] of ["App icon", "Tentacle, waving", "Growth overview", "My desk at 1am"].entries()) {
  if (images.length) await saveAsset({ ...asset, ...media(i)[0], id: `b${i}`, kind: (["logo", "art", "screenshot", "photo"] as const)[i], name, source: "You added this", usedCount: [6, 4, 2, 0][i], createdAt: now - (400 + i) * hour });
}

const memory: [MemoryPart, string, string][] = [
  ["context", "One place to run all your products", "From your landing page"], ["context", "For people who run several small products alone", "From your landing page"],
  ["context", "Runs locally, on your Mac", "You added this"], ["context", "Never claim user numbers yet", "You added this"],
  ["taste", "Show the real app, not a promise", "Picked 7 of 9 times"], ["taste", "Hooks are first person, with a real number", "Picked 5 of 6 times"],
  ["taste", "Soft photos behind the app", "Picked 4 of 6 times"], ["taste", "No emoji on slides", "You added this"],
  ["pick", "this is my whole morning", ""], ["pick", "9 tabs before breakfast", ""], ["pick", "4 tabs I closed forever", ""], ["pick", "i shipped something boring today", ""],
  ["pass", "🚀🔥 10X YOUR STARTUP", ""], ["pass", "SaaS be SaaSing 😂", ""], ["pass", "You NEED this app", ""], ["pass", "In today’s fast-paced digital landscape", ""],
  ["voice", "lowercase, short sentences", "from 14 of your posts"], ["voice", "jokes about working at night", "from 3 posts you starred"],
  ["voice-example", "shipped a settings page. nobody will ever see it. it is beautiful", "You wrote this"],
];
for (const [i, [part, text, evidence]] of memory.entries()) await saveMemory({ id: `m${i}`, productId: "p1", part, text, evidence, createdAt: i });
process.stdout.write(`Sample content is in ${dir}. Stand-in Buffer is at ${fake.url}\n`);
