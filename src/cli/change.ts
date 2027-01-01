import { activeLanguage, languageOf } from "@/lib/languages";
import { partsOf } from "@/lib/thread";
import type { Channel, Draft, MediaItem, PostPart } from "@/lib/types";
import { UserError } from "@/server/action";
import { assetMedia } from "@/server/asset-import";
import { topicList } from "@/server/db/knowledge";
import { listProductChannels } from "@/server/db/products";
import { hideDraft, openDraft, writeDraft } from "@/server/drafts";
import { addLines, hideLines, updateLine } from "@/server/knowledge";
import { saveMedia } from "@/server/media";
import { asList, asText, need, type Command, type Values } from "./command";
import { cannotThread, findDraftId, findProduct, findRow, pickChannels, readBytes, readWords } from "./find";
import { labelsOf } from "./look";
import { draftText, draftView, shortId } from "./show";

const words = { text: { type: "string" }, file: { type: "string" } } as const;
const postOptions = {
  ...words, asset: { type: "string", multiple: true }, channel: { type: "string", multiple: true }, image: { type: "string", multiple: true }, join: { type: "boolean" },
  language: { type: "string" }, format: { type: "string" }, hook: { type: "string" },
} as const;

/** A line with only --- starts the next part of a thread. */
const cutParts = (text: string) => text.replace(/\r\n?/g, "\n").split(/^[ \t]*---[ \t]*$/m).map((t) => t.trim()).filter(Boolean);

/** "photo.png" goes on the first part, "2:photo.png" on the second. */
async function readImages(values: string[], parts: number, product?: string) {
  const found = values.map((value) => {
    const [, part = "1", path] = /^(?:(\d+):)?(.+)$/.exec(value) ?? [];
    if (!path || Number(part) < 1 || Number(part) > parts) throw new UserError(`There is no part ${part} for ${path ?? value}. This post has ${parts}.`);
    return { part: Number(part) - 1, path };
  });
  const images: { part: number; media: MediaItem }[] = [];
  for (const { part, path } of found) images.push({ part, media: product ? await assetMedia(product, path) : await saveMedia(await readBytes(path)) });
  return images;
}

async function withImages(parts: PostPart[], values: Values, product: string) {
  const assets = await readImages(asList(values.asset), parts.length, product);
  const images = [...assets, ...await readImages(asList(values.image), parts.length)];
  return parts.map((p, i) => ({ ...p, media: [...p.media, ...images.filter((m) => m.part === i).map((m) => m.media)] }));
}

const joinedFor = (channels: Channel[], join: boolean) => (join ? cannotThread(channels) : []);

async function reply(draft: Draft, did: string) {
  const view = await draftView(draft, await labelsOf(draft.productId));
  return { data: { draft: view }, text: `${did}\n\n${draftText(view)}` };
}

const draftAdd: Command = {
  usage: "draft add <product> (--text <words> | --file <path or ->) [--channel threads] [--asset [part:]<id>] [--image [part:]<path>] [--join] [--language vi] [--format <name>] [--hook <words>]",
  about: "Save a draft. A line with only --- starts the next part of a thread", options: postOptions,
  async run([name], values) {
    const product = await findProduct(name);
    const texts = cutParts(need(await readWords(asText(values.text), asText(values.file)) ?? undefined, "the words, with --text or --file", draftAdd));
    if (!texts.length) throw new UserError("There are no words in this post.");
    const channels = pickChannels(await listProductChannels(product.id), asList(values.channel));
    const parts = await withImages(texts.map((text) => ({ text, media: [] })), values, product.id);
    return reply(await writeDraft({
      id: null, productId: product.id, parts, channelIds: channels.map((c) => c.id), joined: joinedFor(channels, values.join === true),
      language: asText(values.language) ?? languageOf(texts.join("\n")) ?? activeLanguage(product), formatName: asText(values.format) ?? null, hook: asText(values.hook) ?? null,
    }), "Saved in Drafts.");
  },
};

/** New words keep each part's pictures. Pictures are never dropped without being asked to. */
function newParts(draft: Draft, texts: string[] | null, dropImages: boolean): PostPart[] {
  const before = partsOf(draft).map((p) => (dropImages ? { ...p, media: [] } : p));
  if (!texts) return before;
  if (before.slice(texts.length).some((p) => p.media.length)) throw new UserError("A part you left out has a picture. Keep that part, or add --no-images.");
  return texts.map((text, i) => ({ text, media: before[i]?.media ?? [] }));
}

function newChannels(draft: Draft, mine: Channel[], values: Values) {
  const wanted = asList(values.channel);
  const channels = wanted.length ? pickChannels(mine, wanted) : mine.filter((c) => draft.channelIds.includes(c.id));
  const joined = values.join === undefined ? draft.joined : joinedFor(channels, true);
  return { channelIds: channels.map((c) => c.id), joined };
}

const draftEdit: Command = {
  usage: "draft edit <product> <id> [--text <words> | --file <path or ->] [--channel threads] [--asset [part:]<id>] [--image [part:]<path>] [--no-images] [--join] [--language vi] [--format <name>] [--hook <words>]",
  about: "Change a draft. What you leave out stays as it is", options: { ...postOptions, "no-images": { type: "boolean" } },
  async run([name, id], values) {
    const product = await findProduct(name);
    const draft = await openDraft(await findDraftId(product.id, need(id, "the draft's ID", draftEdit)));
    const text = await readWords(asText(values.text), asText(values.file));
    if (text === null && Object.keys(values).every((k) => k === "json")) throw new UserError(`Nothing to change.\nUse it like this: tentacle ${draftEdit.usage}`);
    const texts = text === null ? null : cutParts(text);
    if (texts?.length === 0) throw new UserError("There are no words in this post. To remove it: tentacle draft remove <product> <id>");
    const parts = await withImages(newParts(draft, texts, values["no-images"] === true), values, product.id);
    const meta = {
      ...(values.language !== undefined && { language: asText(values.language) ?? null }),
      ...(values.format !== undefined && { formatName: asText(values.format) ?? null }),
      ...(values.hook !== undefined && { hook: asText(values.hook) ?? null }),
    };
    return reply(await writeDraft({ id: draft.id, productId: product.id, parts, ...newChannels(draft, await listProductChannels(product.id), values), ...meta }), "Changed.");
  },
};

const draftRemove: Command = {
  usage: "draft remove <product> <id> [--undo]", about: "Remove a draft, or bring it back with --undo", options: { undo: { type: "boolean" } },
  async run([name, part], values) {
    const product = await findProduct(name);
    const undo = values.undo === true;
    const id = await findDraftId(product.id, need(part, "the draft's ID", draftRemove), { removed: undo });
    await hideDraft(id, !undo);
    return { data: { id, removed: !undo }, text: undo ? "Back in Drafts." : `Removed. Bring it back: tentacle draft remove ${product.slug} ${shortId(id)} --undo` };
  },
};

async function findTopic(productId: string, productName: string, value: string) {
  const { topics } = await topicList(productId, productName);
  const found = topics.find((t) => [t.id, t.name].some((n) => n.replace(/’/g, "'").toLowerCase() === value.replace(/’/g, "'").toLowerCase()));
  if (!found) throw new UserError(`There is no topic called “${value}”. Topics: ${topics.map((t) => t.id).join(", ")}.`);
  return found;
}

/** A saved line. Quotes live with the assets, and the rest in memory. */
async function findLine(productId: string, id: string, removed: boolean) {
  const open = removed ? "removed_at IS NOT NULL" : "removed_at IS NULL";
  const fact = await findRow("memory_item", `part IN ('context','never') AND ${open}`, productId, id);
  const row = fact ?? await findRow("asset", `kind = 'quote' AND ${open}`, productId, id);
  if (!row) throw new UserError(`No ${removed ? "removed line" : "line"} has the ID “${id}”. See them with: tentacle knowledge <product>`);
  const topic = fact?.part === "never" ? "never" : String(row.topic ?? (fact ? "about" : "quotes"));
  return { id: String(row.id), quote: !fact, topic, text: String(row.text) };
}

const knowledgeAdd: Command = {
  usage: "knowledge add <product> --topic <topic> (--text <line> | --file <path or ->)", about: "Add facts to a topic, one per line", options: { ...words, topic: { type: "string" } },
  async run([name], values) {
    const product = await findProduct(name);
    const topic = await findTopic(product.id, product.name, need(asText(values.topic), "a topic, with --topic", knowledgeAdd));
    const text = need(await readWords(asText(values.text), asText(values.file)) ?? undefined, "the fact, with --text or --file", knowledgeAdd);
    const ids = await addLines(product.id, topic.id, text, "Added with the tentacle command");
    return { data: { topic: topic.id, ids }, text: `Added to ${topic.name}: ${ids.map(shortId).join(", ")}` };
  },
};

const knowledgeEdit: Command = {
  usage: "knowledge edit <product> <id> [--text <line>] [--topic <topic>]", about: "Change a line, or move it to another topic", options: { text: { type: "string" }, topic: { type: "string" } },
  async run([name, id], values) {
    const product = await findProduct(name);
    const line = await findLine(product.id, need(id, "the line's ID", knowledgeEdit), false);
    const [text, wanted] = [asText(values.text), asText(values.topic)];
    if (text === undefined && wanted === undefined) throw new UserError(`Nothing to change.\nUse it like this: tentacle ${knowledgeEdit.usage}`);
    const { topics } = await topicList(product.id, product.name);
    // A line whose topic was removed shows under About, so it is saved there too.
    const topic = wanted ? (await findTopic(product.id, product.name, wanted)).id : topics.some((t) => t.id === line.topic) ? line.topic : "about";
    await updateLine(product.id, line.id, line.quote, topic, text ?? line.text);
    return { data: { id: line.id, topic, before: line.text, text: text ?? line.text }, text: `Changed ${shortId(line.id)}. It said: ${line.text}` };
  },
};

const knowledgeRemove: Command = {
  usage: "knowledge remove <product> <id> [--undo]", about: "Remove a line, or bring it back with --undo", options: { undo: { type: "boolean" } },
  async run([name, id], values) {
    const product = await findProduct(name);
    const undo = values.undo === true;
    const line = await findLine(product.id, need(id, "the line's ID", knowledgeRemove), undo);
    await hideLines(product.id, [line.id], line.quote, !undo);
    return { data: { id: line.id, removed: !undo, text: line.text }, text: undo ? `Back: ${line.text}` : `Removed: ${line.text}\nBring it back: tentacle knowledge remove ${product.slug} ${shortId(line.id)} --undo` };
  },
};

export const change = {
  "draft add": draftAdd, "draft edit": draftEdit, "draft remove": draftRemove,
  "knowledge add": knowledgeAdd, "knowledge edit": knowledgeEdit, "knowledge remove": knowledgeRemove,
};
