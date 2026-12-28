import { isChannelName } from "@/lib/channels";
import { knowledgeLines } from "@/lib/topics";
import type { Post, Product } from "@/lib/types";
import { localZone } from "@/lib/when";
import { UserError } from "@/server/action";
import { channelLabelOf, listLasts } from "@/server/batches";
import { getConnection } from "@/server/connections";
import { listWaitingBatches } from "@/server/db/batches";
import { listAssets, listMemory } from "@/server/db/create";
import { topicList } from "@/server/db/knowledge";
import { listDrafts, listPosts } from "@/server/db/posts";
import { listProductChannels, listProducts } from "@/server/db/products";
import { loadFormats } from "@/server/formats";
import { memoryPrompt } from "@/server/memory";
import { queueLimit, readTimes, syncPosts } from "@/server/posts";
import { asList, asText, type Command } from "./command";
import { findProduct, pickChannels } from "./find";
import { clock, count, draftText, draftView, lines, numbersText, partsText, postView, shortId } from "./show";

export async function labelsOf(productId: string) {
  return new Map((await listProductChannels(productId)).map((c) => [c.id, channelLabelOf(c)]));
}

/** Uses what was read in the last hour, unless `force`. Says so when Buffer couldn't be asked. */
async function checkBuffer(force: boolean) {
  const { syncedAt, error } = await syncPosts({ force });
  return { checkedAt: syncedAt === null ? null : new Date(syncedAt).toISOString(), error };
}
const staleText = (b: { checkedAt: string | null; error: string | null }) =>
  b.error && `Buffer couldn't be checked: ${b.error} This is from ${b.checkedAt ? clock(Date.parse(b.checkedAt)) : "before the first check"}.`;

const waitingStates: Post["state"][] = ["sending", "scheduled", "failed"];

async function productStatus(product: Product) {
  const [channels, drafts, posts, lists] = await Promise.all([
    listProductChannels(product.id), listDrafts(product.id), listPosts(product.id, waitingStates), listWaitingBatches(product.id, Date.now() - listLasts)]);
  const next = posts.filter((p) => p.state === "scheduled" && p.dueAt).map((p) => p.dueAt ?? 0).sort((a, b) => a - b)[0];
  return {
    product: product.slug, name: product.name, drafts: drafts.length, failed: posts.filter((p) => p.state === "failed").length,
    channels: channels.map((c) => ({ label: channelLabelOf(c), disconnected: c.disconnected, waiting: posts.filter((p) => p.channelId === c.id && p.state !== "failed").length, room: queueLimit })),
    nextPost: next ? new Date(next).toISOString() : null, lists: lists.map((b) => ({ id: b.id, posts: b.items.length })),
  };
}

const status: Command = {
  usage: "status [product]", about: "Buffer, drafts and the queue, for one product or all of them",
  async run([name]) {
    const products = name ? [await findProduct(name)] : await listProducts();
    const checked = await checkBuffer(false);
    const [buffer, rows] = [await getConnection(), await Promise.all(products.map(productStatus))];
    const row = (r: (typeof rows)[number]) => lines(`${r.name} (${r.product})`, `  ${count(r.drafts, "draft")}${r.failed ? `, ${r.failed} failed` : ""}`,
      ...r.channels.map((c) => `  ${c.label}: ${c.disconnected ? "disconnected in Buffer" : `${c.waiting} of ${c.room} waiting`}`), r.channels.length === 0 && "  No channel yet",
      r.nextPost && `  Next post: ${clock(Date.parse(r.nextPost))}`, ...r.lists.map((l) => `  List ${l.id} is waiting for a yes: ${count(l.posts, "post")}`));
    return { data: { buffer: { state: buffer.state, ...checked }, products: rows }, text: lines(`Buffer: ${buffer.state}`, staleText(checked), "", rows.map(row).join("\n\n")) };
  },
};

const results: Command = {
  usage: "results <product> [--days 30]", about: "Posts that went out, most viewed first", options: { days: { type: "string" } },
  async run([name], values) {
    const product = await findProduct(name);
    const days = Number(asText(values.days) ?? 30);
    if (!Number.isInteger(days) || days < 1) throw new UserError("Give a whole number of days, like --days 30.");
    const checked = await checkBuffer(false);
    const labels = await labelsOf(product.id);
    const posts = (await listPosts(product.id, ["published"])).filter((p) => (p.sentAt ?? 0) > Date.now() - days * 86_400_000)
      .map((p) => postView(p, labels)).sort((a, b) => (b.numbers?.views ?? -1) - (a.numbers?.views ?? -1));
    const text = posts.map((p) => lines(`${p.at ? clock(Date.parse(p.at)) : "No date"}  ${p.channel}  ${numbersText(p.numbers)}`, `    ${p.parts[0].text.split("\n")[0].slice(0, 100)}`, p.url && `    ${p.url}`));
    return { data: { buffer: checked, posts }, text: lines(staleText(checked), text.join("\n\n") || `Nothing went out in the last ${days} days.`) };
  },
};

const drafts: Command = {
  usage: "drafts <product>", about: "Drafts, in full, and what stops each one from going out",
  async run([name]) {
    const product = await findProduct(name);
    const labels = await labelsOf(product.id);
    const list = await Promise.all((await listDrafts(product.id)).map((d) => draftView(d, labels)));
    return { data: { drafts: list }, text: list.map(draftText).join("\n\n") || "No drafts." };
  },
};

const queue: Command = {
  usage: "queue <product> [--refresh]", about: "Posts waiting to go out, and any that failed", options: { refresh: { type: "boolean" } },
  async run([name], values) {
    const product = await findProduct(name);
    const checked = await checkBuffer(values.refresh === true);
    const labels = await labelsOf(product.id);
    const posts = (await listPosts(product.id, waitingStates)).map((p) => postView(p, labels));
    const stateText = { sending: "Waiting for Buffer to confirm", scheduled: "Scheduled", failed: "Failed" } as Record<string, string>;
    const text = posts.map((p) => lines(`${p.at ? clock(Date.parse(p.at)) : "Next free time"}  ${p.channel}  ${stateText[p.state]}`, partsText(p.parts), p.error && `  ${p.error}`));
    return { data: { buffer: checked, posts }, text: lines(staleText(checked), text.join("\n\n") || "The queue is empty.") };
  },
};

const knowledge: Command = {
  usage: "knowledge <product>", about: "What is true about a product, by topic, with IDs",
  async run([name]) {
    const product = await findProduct(name);
    const { topics } = await topicList(product.id, product.name);
    const saved = knowledgeLines(await listMemory(product.id), await listAssets(product.id), topics);
    const data = topics.map((t) => ({ topic: t.id, name: t.name, lines: saved.filter((l) => l.topic === t.id).map(({ id, text, evidence }) => ({ id, text, evidence })) }));
    return { data: { topics: data }, text: data.map((t) => lines(`${t.name} (${t.topic})`, ...t.lines.map((l) => `  ${shortId(l.id)}  ${l.text}`), t.lines.length === 0 && "  Nothing yet")).join("\n\n") };
  },
};

const formats: Command = {
  usage: "formats <product> [--channel threads]", about: "Formats for a channel, plus the voice, rules and facts to write with", options: { channel: { type: "string" } },
  async run([name], values) {
    const product = await findProduct(name);
    const channel = asText(values.channel)?.toLowerCase() ?? "threads";
    if (!isChannelName(channel)) throw new UserError("Choose threads, reddit, x, youtube or linkedin.");
    const list = (await loadFormats()).filter((f) => f.channel === channel).map(({ id, name: title, why, example, parts, hasImage }) => ({ id, name: title, why, example, parts, hasImage }));
    const writing = await memoryPrompt(product.id, channel);
    return { data: { channel, formats: list, writing }, text: lines(...list.map((f) => lines(`${f.name}${f.hasImage ? " (with a picture)" : ""}: ${f.why}`, `${f.example}\n`)), "Write with this", writing) };
  },
};

const times: Command = {
  usage: "times <product> [--channel threads]", about: "Next free times to post", options: { channel: { type: "string", multiple: true } },
  async run([name], values) {
    const product = await findProduct(name);
    const channels = pickChannels(await listProductChannels(product.id), asList(values.channel));
    if (!channels.length) throw new UserError(`${product.name} has no channel yet. Assign one in its Settings.`);
    const checked = await checkBuffer(false);
    const { free, taken } = await readTimes(channels.map((c) => c.id));
    const names = channels.map(channelLabelOf);
    const data = { zone: localZone(), channels: names, free: free.map((at) => new Date(at).toISOString()), taken: taken.map((t) => ({ at: new Date(t.at).toISOString(), title: t.title })) };
    return { data, text: lines(staleText(checked), `Free on ${names.join(", ")}:`, ...free.map((at) => `  ${clock(at)}`), free.length === 0 && "  None in the next 14 days", taken.length > 0 && "Taken:", ...taken.map((t) => `  ${clock(t.at)}  ${t.title}`)) };
  },
};

export const look = { status, results, drafts, queue, knowledge, formats, times };
