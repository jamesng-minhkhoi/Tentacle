import "server-only";
import { blanksIn } from "@/lib/blanks";
import { canThread, findIssues, partsOf } from "@/lib/thread";
import { limits } from "@/lib/threads-limits";
import type { Channel, Draft, PostPart } from "@/lib/types";
import { isUserError, UserError } from "./action";
import { assetMedia } from "./asset-import";
import { cannotThread, pickChannels } from "./channel-selection";
import { db, one } from "./db";
import { getDraft, insertDraft, listGroup } from "./db/posts";
import { listProductChannels } from "./db/products";
import { withSizes } from "./draft-input";
import { buildDraft } from "./drafts";
import { withLock } from "./lock";
import { manifest } from "./manifest";
import { InputError, stableId, type Problem } from "./read-input";

export function channelRules(c: Channel) {
  const known = Object.hasOwn(limits, c.service);
  return { id: c.id, name: c.displayName || c.name, service: c.service, connected: !c.disconnected, known,
    thread: canThread(c.service), counting: known ? c.service === "threads" ? "UTF-8 bytes" : "characters" : null,
    ...(known ? limits[c.service] : { warning: `No verified limits for ${c.service}. Review manually.` }) };
}

type Entry = Awaited<ReturnType<typeof manifest>>["posts"][number];
function problem(issues: Problem[], path: string, error: unknown) {
  if (!isUserError(error)) throw error;
  issues.push({ path, code: "invalid", message: error.message });
}

async function resolveParts(product: string, entry: Entry, issues: Problem[], warnings: string[]) {
  const parts: PostPart[] = [];
  for (const [i, part] of entry.parts.entries()) {
    const path = `${entry.key}.parts[${i}]`;
    const media = [];
    for (const [j, asset] of part.assets.entries()) {
      try {
        const item = await assetMedia(product, asset.id);
        if (!asset.alt) warnings.push(`${path} uses the asset name as alt text for ${asset.id}.`);
        media.push({ ...item, alt: asset.alt ?? item.alt });
      } catch (error) { problem(issues, `${path}.assets[${j}]`, error); }
    }
    for (const blank of blanksIn(part.text)) issues.push({ path, code: "blank", message: `Fill in [${blank}].` });
    parts.push({ text: part.text, media });
  }
  return parts;
}

function resolveChannels(mine: Channel[], entry: Entry, issues: Problem[], warnings: string[]) {
  const channels: Channel[] = [];
  for (const name of entry.channels) {
    try {
      const matches = pickChannels(mine, [name]);
      const c = matches[0];
      if (matches.length !== 1 || channels.includes(c)) throw new UserError(`Use one distinct account ID for ${name}.`);
      if (c.disconnected) throw new UserError(`${name} is disconnected.`);
      const rules = channelRules(c);
      if ("warning" in rules) warnings.push(`${entry.key}: ${rules.warning}`);
      channels.push(c);
    } catch (error) { problem(issues, entry.key + ".channels", error); }
  }
  return channels;
}

async function status(draft: Draft) {
  if ((await listGroup(draft.id)).some(p => p.state !== "cancelled")) return "already-sent";
  const before = await getDraft(draft.id);
  if (!before) return "created";
  if (await one("SELECT id FROM draft WHERE id=? AND removed_at IS NOT NULL", [draft.id])) return "removed";
  const content = (d: Draft) => JSON.stringify(insertDraft({ ...d, createdAt: 0, updatedAt: 0 }).args);
  return content(before) === content(draft) ? "unchanged" : "conflict";
}

export async function importDrafts(productId: string, file: string, dryRun: boolean) {
  const { posts: entries, issues } = await manifest(file);
  const mine = await listProductChannels(productId);
  const warnings: string[] = [];
  const drafts: { key: string; draft: Draft }[] = [];
  for (const entry of entries) {
    const channels = resolveChannels(mine, entry, issues, warnings);
    const parts = await resolveParts(productId, entry, issues, warnings);
    try {
      const draft = await buildDraft({ ...entry, productId, id: null, parts, channelIds: channels.map(c => c.id), joined: entry.join ? cannotThread(channels) : [] });
      draft.id = stableId(productId, entry.key);
      const sized = await Promise.all(partsOf(draft).map(async p => ({ ...p, media: await withSizes(p.media) })));
      for (const c of channels) for (const issue of findIssues(c.service, sized, draft.joined.includes(c.id))) {
        issues.push({ path: `${entry.key}.parts[${issue.part}]`, code: issue.kind, message: issue.text });
      }
      drafts.push({ key: entry.key, draft });
    } catch (error) { problem(issues, entry.key, error); }
  }
  if (issues.length) throw new InputError(issues);
  async function save() {
    const posts = [], inserts = [];
    for (const { key, draft } of drafts) {
      const result = await status(draft);
      if (result === "created") inserts.push(insertDraft(draft));
      posts.push({ key, id: draft.id, status: result });
    }
    if (!dryRun && inserts.length) await (await db()).batch(inserts, "write");
    return { dryRun, posts, warnings };
  }
  return dryRun ? save() : withLock(`draft-import:${productId}`, save, { wait: 10000, busy: "Another import is running." });
}
