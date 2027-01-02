import { link, mkdtemp, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { isKind } from "@/lib/asset-kinds";
import { isChannelName } from "@/lib/channels";
import { exampleText, partsFor } from "@/lib/composer";
import { activeLanguage, inLanguage, languageCode } from "@/lib/languages";
import { formatMemory } from "@/lib/memory-prompt";
import { guessFits, placeMeta, suits } from "@/lib/places";
import { knowledgeLines, topicsFor } from "@/lib/topics";
import { UserError } from "@/server/action";
import type { CloudClient } from "./cloud-client";
import { asset, format, memory, place, product, topic, type CloudProduct } from "./cloud-rows";
import { asText, type Values } from "./command";

const byTime = <T extends { createdAt: number }>(a: T, b: T) => a.createdAt - b.createdAt;
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
export async function listProducts(client: CloudClient) { return (await client.products()).map(product).sort(byTime); }
export async function findCloudProduct(client: CloudClient, value: string | undefined) {
  if (!value?.trim()) throw new UserError("Name an authorized cloud product.");
  const matches = (await listProducts(client)).filter(p => same(p.slug, value) || same(p.name, value) || p.id === value);
  if (matches.length !== 1) throw new UserError("Cloud product not found or ambiguous. Use cloud products.");
  return matches[0];
}

async function material(client: CloudClient, p: CloudProduct) {
  const [rawMemory, rawAssets, rawTopics] = await Promise.all([client.all(p.id, "knowledge"), client.all(p.id, "assets"), client.all(p.id, "topics")]);
  const items = rawMemory.map(r => memory(r, p.id)).sort(byTime);
  const assets = rawAssets.map(r => asset(r, p.id)).sort((a, b) => b.createdAt - a.createdAt);
  const topics = topicsFor(p.knowledgeKind, p.name, rawTopics.map(topic));
  return { items, assets, topics };
}

export async function knowledge(client: CloudClient, p: CloudProduct) {
  const { items, assets, topics } = await material(client, p);
  const saved = knowledgeLines(items, assets, topics);
  const data = topics.map(t => ({ topic: t.id, name: t.name, lines: saved.filter(l => l.topic === t.id).map(({ id, text, evidence }) => ({ id, text, evidence })) }));
  return { data: { topics: data }, text: data.map(t => [t.name, ...t.lines.map(l => l.id + "  " + l.text)].join("\n")).join("\n\n") };
}

export async function formats(client: CloudClient, p: CloudProduct, values: Values) {
  const channel = asText(values.channel)?.toLowerCase() ?? "threads";
  if (!isChannelName(channel)) throw new UserError("Choose threads, reddit, x, youtube, linkedin or facebook.");
  const raw = asText(values.language);
  const language = raw ? languageCode(raw) : activeLanguage(p);
  if (!language) throw new UserError("Choose a valid language code.");
  const [rawFormats, { items, assets, topics }] = await Promise.all([client.all(p.id, "formats"), material(client, p)]);
  const list = rawFormats.map(format).sort(byTime).filter(f => f.channel === channel && inLanguage(f.languages, language)).map(f => ({
    id: f.id, name: f.name, why: f.why, example: f.examples?.[language] ? exampleText(partsFor(f, language)) : f.example,
    parts: partsFor(f, language), hasImage: f.hasImage, languages: f.languages ?? null, ...(channel === "facebook" ? { source: f.source } : {}),
  }));
  const facts = knowledgeLines(items, assets, topics).map(f => ({ ...f, languages: null }));
  const writing = formatMemory([...facts, ...items.filter(m => m.part !== "context" && m.part !== "never")], channel, undefined, topics, language);
  const researchRules = channel === "facebook" ? items.filter(m => m.channel === channel && m.part === "rule" && inLanguage(m.languages, language)).map(({ id, text, evidence, languages }) => ({ id, text, evidence, languages })) : undefined;
  return { data: { channel, language, formats: list, writing, ...(researchRules ? { researchRules } : {}) }, text: [...list.map(f => f.name + "\n" + f.example), "Write with this\n" + writing].join("\n\n") };
}

async function saveVerifiedMedia(client: CloudClient, p: CloudProduct, id: string, out: string) {
  const all = (await client.all(p.id, "assets")).map(r => asset(r, p.id));
  const selected = all.find(a => a.id === id);
  if (!selected?.mediaAvailable || !selected.mediaSha256 || !selected.mediaSize || !selected.mime) throw new UserError("No verified downloadable media for that asset.");
  const bytes = await client.download(p.id, selected.id, { sha256: selected.mediaSha256, size: selected.mediaSize, mime: selected.mime });
  const path = resolve(process.env.TENTACLE_CWD ?? process.cwd(), out);
  // Write verified bytes into an owned temporary directory, then link atomically without overwrite.
  let temp: string | undefined;
  try {
    temp = await mkdtemp(join(dirname(path), ".tentacle-media-"));
    const staged = join(temp, "asset");
    await writeFile(staged, bytes, { mode: 0o600, flag: "wx" });
    await link(staged, path);
  } catch { throw new UserError("Cannot create the selected output file. Existing files are never overwritten."); }
  finally { if (temp) await rm(temp, { recursive: true, force: true }); }
  const data = { id, path, sha256: selected.mediaSha256, bytes: bytes.length };
  return { data, text: "Verified media saved: " + path };
}
function downloadOptions(values: Values) {
  const download = asText(values.download), out = asText(values.out);
  if (download === undefined && out === undefined) return null;
  if (!download?.trim() || !out?.trim() || values.kind !== undefined || values.language !== undefined || values.find !== undefined) throw new UserError("Use --download <exact-id> --out <new-file> without filters.");
  return { download, out };
}
function assetFilters(values: Values) {
  const kind = asText(values.kind);
  if (kind !== undefined && !isKind(kind)) throw new UserError("Unknown asset kind.");
  const raw = asText(values.language);
  const language = raw === "none" ? "none" : raw === undefined ? null : languageCode(raw);
  if (raw !== undefined && !language) throw new UserError("Give a language or none.");
  const find = asText(values.find)?.toLowerCase() ?? "";
  return { kind, language, find };
}
export async function assets(client: CloudClient, p: CloudProduct, values: Values) {
  const file = downloadOptions(values);
  if (file) return saveVerifiedMedia(client, p, file.download, file.out);
  const { kind, language, find } = assetFilters(values);
  const list = (await client.all(p.id, "assets")).map(r => asset(r, p.id)).sort((a, b) => b.createdAt - a.createdAt)
    .filter(a => (!kind || a.kind === kind) && (!language || a.language === language) && [a.name, a.text].join(" ").toLowerCase().includes(find));
  const data = list.map(a => ({ ...a, mediaPath: a.mediaAvailable ? "/v1/products/" + encodeURIComponent(p.id) + "/assets/" + encodeURIComponent(a.id) : null }));
  return { data: { assets: data }, text: data.map(a => [a.id, a.kind, a.language ?? "?", a.name, a.mediaAvailable ? "media available" : "no verified media"].join("  ")).join("\n") };
}

const verifiedRank = (v: string) => v === "official" ? 0 : v === "secondhand" ? 1 : v === "link" ? 2 : 3;
const barrierRank = (v: string) => v === "none" ? 0 : v === "low" ? 1 : v === "medium" ? 2 : 3;
type ListedPlace = ReturnType<typeof place>;
function placeOrder(a: ListedPlace, b: ListedPlace) {
  return b.added - a.added || a.priority - b.priority || verifiedRank(a.verified) - verifiedRank(b.verified) ||
    barrierRank(a.barrier) - barrierRank(b.barrier) || a.name.toLowerCase().localeCompare(b.name.toLowerCase(), "en");
}
export async function places(client: CloudClient, p: CloudProduct, values: Values) {
  const words = (asText(values.find) ?? "").toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6);
  const fits = p.fits ?? guessFits(p.modules, p.knowledgeKind);
  const found = (await client.all(p.id, "places")).map(r => place(r, p.id)).sort(placeOrder).filter(v => {
    const haystack = [v.name, v.url, v.audience ?? "", v.kind].join(" ").toLowerCase();
    return words.every(w => haystack.includes(w)) && (v.use !== null || suits(v, fits));
  });
  const shown = values.all === true ? found : found.slice(0, 20);
  const data = shown.map(({ added, ...v }) => { void added; return v; });
  return { data: { matches: found.length, places: data }, text: data.map(v => v.id + "  " + v.name + "\n    " + placeMeta(v) + "  " + v.url).join("\n") };
}
