import { isChannelName } from "@/lib/channels";
import { exampleText, partsFor } from "@/lib/composer";
import { activeLanguage, inLanguage, languageCode, languageLabel, productLanguages } from "@/lib/languages";
import { comparePosts, type CompareBy } from "@/lib/post-result";
import { dualTimeLabel } from "@/lib/posting-hours";
import { knowledgeLines } from "@/lib/topics";
import type { Post, Product } from "@/lib/types";
import { localZone } from "@/lib/when";
import { UserError } from "@/server/action";
import { channelLabelOf, listLasts } from "@/server/batches";
import { getConnection } from "@/server/connections";
import { listWaitingBatches } from "@/server/db/batches";
import { listAssets, listFormats, listMemory } from "@/server/db/create";
import { topicList } from "@/server/db/knowledge";
import { listDrafts, listPosts } from "@/server/db/posts";
import { getProduct, listProductChannels, listProducts } from "@/server/db/products";
import { loadFormats } from "@/server/formats";
import { memoryPrompt } from "@/server/memory";
import { queueLimit, readTimes, syncPosts } from "@/server/posts";
import { addProductLanguage, removeProductLanguage, selectProductLanguage } from "@/server/products";
import { asList, asText, type Command } from "./command";
import { findProduct, pickChannels } from "./find";
import { clock, count, draftText, draftView, langText, lines, numbersText, partsText, postView, shortId } from "./show";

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

const compareKinds = ["language", "format", "hook"] as const;
const isCompareBy = (v: string): v is CompareBy => (compareKinds as readonly string[]).includes(v);

const results: Command = {
  usage: "results <product> [--days 30] [--by language|format|hook]", about: "Posts that went out, most viewed first, or compared by group",
  options: { days: { type: "string" }, by: { type: "string" } },
  async run([name], values) {
    const product = await findProduct(name);
    const days = Number(asText(values.days) ?? 30);
    if (!Number.isInteger(days) || days < 1) throw new UserError("Give a whole number of days, like --days 30.");
    const byRaw = asText(values.by)?.toLowerCase();
    if (byRaw !== undefined && !isCompareBy(byRaw)) throw new UserError("Choose language, format or hook for --by.");
    const checked = await checkBuffer(false);
    const rawPosts = (await listPosts(product.id, ["published"])).filter((p) => (p.sentAt ?? 0) > Date.now() - days * 86_400_000);
    if (byRaw) {
      const groups = comparePosts(rawPosts, byRaw);
      const text = groups.map((g) => `${g.label}  ${count(g.posts, "post")}  ${g.medianViews === null ? (g.note ?? "no views yet") : `${g.medianViews.toLocaleString("en-US")} median views`}`);
      return { data: { buffer: checked, by: byRaw, groups }, text: lines(staleText(checked), text.join("\n") || `Nothing went out in the last ${days} days.`) };
    }
    const labels = await labelsOf(product.id);
    const posts = rawPosts.map((p) => postView(p, labels)).sort((a, b) => (b.numbers?.views ?? -1) - (a.numbers?.views ?? -1));
    const text = posts.map((p) => lines(`${p.at ? clock(Date.parse(p.at)) : "No date"}  ${p.channel}  ${langText(p.language)}  ${numbersText(p.numbers)}`, `    ${p.parts[0].text.split("\n")[0].slice(0, 100)}`, p.url && `    ${p.url}`));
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
    const text = posts.map((p) => lines(`${p.at ? clock(Date.parse(p.at)) : "Next free time"}  ${p.channel}  ${langText(p.language)}  ${stateText[p.state]}`, partsText(p.parts), p.error && `  ${p.error}`));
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

/** The language asked for, or the one this product used last. */
function languageFor(product: Product, raw: string | undefined): string {
  const code = raw ? languageCode(raw) : activeLanguage(product);
  if (!code) throw new UserError(`“${raw}” isn't a language code. Try en, vi, ja or pt-BR.`);
  return code;
}

const formats: Command = {
  usage: "formats <product> [--channel threads] [--language vi]", about: "Formats for a channel, plus the voice, rules and facts to write with",
  options: { channel: { type: "string" }, language: { type: "string" } },
  async run([name], values) {
    const product = await findProduct(name);
    const channel = asText(values.channel)?.toLowerCase() ?? "threads";
    if (!isChannelName(channel)) throw new UserError("Choose threads, reddit, x, youtube, linkedin or facebook.");
    const language = languageFor(product, asText(values.language));
    const list = (channel === "facebook" ? await listFormats() : await loadFormats()).filter((f) => f.channel === channel && inLanguage(f.languages, language)).map((f) => ({
      id: f.id, name: f.name, why: f.why, example: f.examples?.[language] ? exampleText(partsFor(f, language)) : f.example, parts: partsFor(f, language), hasImage: f.hasImage, languages: f.languages ?? null, ...(channel === "facebook" ? { source: f.source } : {}),
    }));
    const writing = await memoryPrompt(product.id, channel, undefined, language);
    const researchRules = channel === "facebook" ? (await listMemory(product.id)).filter(m => m.channel === channel && m.part === "rule" && inLanguage(m.languages, language)).map(({ id, text, evidence, languages }) => ({ id, text, evidence, languages })) : undefined;
    return { data: { channel, language, formats: list, writing, ...(researchRules ? { researchRules } : {}) }, text: lines(...list.map((f) => lines(`${f.name}${f.hasImage ? " (with a picture)" : ""}: ${f.why}`, `${f.example}\n`)), "Write with this", writing) };
  },
};

const times: Command = {
  usage: "times <product> [--channel threads] [--language vi] [--format <name>]", about: "Next free times to post",
  options: { channel: { type: "string", multiple: true }, language: { type: "string" }, format: { type: "string" } },
  async run([name], values) {
    const product = await findProduct(name);
    const channels = pickChannels(await listProductChannels(product.id), asList(values.channel));
    if (!channels.length) throw new UserError(`${product.name} has no channel yet. Assign one in its Settings.`);
    const language = languageFor(product, asText(values.language));
    const checked = await checkBuffer(false);
    const { free, taken, readerZone } = await readTimes(channels.map((c) => c.id), null, { language, formatName: asText(values.format) ?? null });
    const names = channels.map(channelLabelOf);
    const ownerZone = localZone();
    // Two zones can show the same clock, like Bangkok and Ho Chi Minh City. Then one time is enough.
    const both = (at: number) => (readerZone ? dualTimeLabel(at, ownerZone, readerZone) : "");
    const slotLine = (at: number) => `  ${clock(at)}${both(at).includes(" for you") ? `  (${both(at)})` : ""}`;
    const data = { zone: ownerZone, readerZone: readerZone ?? null, channels: names, free: free.map((at) => new Date(at).toISOString()), taken: taken.map((t) => ({ at: new Date(t.at).toISOString(), title: t.title })) };
    return { data, text: lines(staleText(checked), `Free on ${names.join(", ")}:`, ...free.map(slotLine), free.length === 0 && "  None in the next 14 days", taken.length > 0 && "Taken:", ...taken.map((t) => `  ${clock(t.at)}  ${t.title}`)) };
  },
};

const languages: Command = {
  usage: "languages <product> [--add ja] [--remove ja] [--use vi]", about: "See or change a product's languages",
  options: { add: { type: "string" }, remove: { type: "string" }, use: { type: "string" } },
  async run([name], values) {
    const product = await findProduct(name);
    const [add, remove, use] = [asText(values.add), asText(values.remove), asText(values.use)];
    if (add) await addProductLanguage(product.id, add);
    if (remove) await removeProductLanguage(product.id, remove);
    if (use) await selectProductLanguage(product.id, use);
    const fresh = (await getProduct(product.id)) ?? product;
    const list = productLanguages(fresh);
    const current = activeLanguage(fresh);
    return {
      data: { languages: list, current },
      text: list.map((code) => `${code === current ? "* " : "  "}${languageLabel(code)} [${code}]`).join("\n"),
    };
  },
};

export const look = { status, results, drafts, queue, knowledge, formats, times, languages };
