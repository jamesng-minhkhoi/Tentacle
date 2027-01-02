import { createHash } from "node:crypto";
import { blanksIn } from "@/lib/blanks";
import { languageCode } from "@/lib/languages";
import { titleFrom } from "@/lib/post-title";
import { UserError } from "@/server/action";
import { manifest } from "@/server/manifest";
import { InputError, stableId } from "@/server/read-input";
import { asText, type Values } from "./command";
import type { CloudClient, Row } from "./cloud-client";
import type { CloudProduct } from "./cloud-rows";

type Entry = Awaited<ReturnType<typeof manifest>>["posts"][number];
const hash = (v: unknown) => createHash("sha256").update(JSON.stringify(v)).digest("hex");
const keyPattern = /^[a-zA-Z0-9_:-]{1,100}$/;
function mediaMetadata(row: Row | undefined) {
  if (!row || row.media_available !== 1 || typeof row.media_sha256 !== "string" || !/^[a-f0-9]{64}$/.test(row.media_sha256) ||
    typeof row.media_size !== "number" || typeof row.mime !== "string") throw new UserError("An attachment is missing, removed, unverified or outside this product.");
  return { size: row.media_size, mime: row.mime };
}
function formatName(entry: Entry, formats: Row[]) {
  if (!entry.formatName) return undefined;
  const matches = formats.filter(f => f.id === entry.formatName || f.name === entry.formatName);
  if (matches.length !== 1 || typeof matches[0].name !== "string" || matches[0].name.length > 80) throw new UserError("Use an exact saved cloud format ID or name.");
  return matches[0].name;
}
async function plan(client: CloudClient, product: CloudProduct, entries: Entry[]) {
  const assets = new Map((await client.all(product.id, "assets")).map(a => [a.id, a]));
  const formats = await client.all(product.id, "formats");
  const verified = new Set<string>();
  const drafts = [];
  for (const entry of entries) {
    const refs = entry.parts.flatMap(p => p.assets);
    if (refs.length > 20 || new Set(refs.map(a => a.id)).size > 12) throw new UserError("Use at most 20 attachment references and 12 distinct asset IDs per draft.");
    for (const ref of refs) {
      const expected = mediaMetadata(assets.get(ref.id));
      if (!verified.has(ref.id)) await client.verifyMedia(product.id, ref.id, expected);
      verified.add(ref.id);
    }
    if (entry.parts.some(p => p.text.length > 10000 || blanksIn(p.text).length)) throw new UserError("Fill all placeholders and use at most 10,000 characters per part.");
    const body = {
      title: titleFrom(entry.parts[0].text) || entry.key.slice(0, 150), caption: entry.parts[0].text,
      ...(entry.language ? { language: languageCode(entry.language) } : {}),
      ...(entry.formatName ? { formatName: formatName(entry, formats) } : {}),
      ...(entry.hook ? { hook: entry.hook } : {}),
      parts: entry.parts,
    };
    if (Buffer.byteLength(JSON.stringify(body)) > 60000) throw new UserError("Draft exceeds the 60 KB cloud payload limit.");
    drafts.push({ key: entry.key, id: stableId(product.id, entry.key), body });
  }
  return drafts;
}
export async function importCloudDrafts(client: CloudClient, product: CloudProduct, values: Values) {
  const file = asText(values.file), request = asText(values["request-key"]);
  if (!file || ["id", "title", "caption", "format", "language", "hook"].some(k => values[k] !== undefined)) throw new UserError("Use --action import --file <version-1 JSON> without individual draft fields.");
  if ((request !== undefined && !keyPattern.test(request)) || (values.apply === true && !request)) throw new UserError("Saving an import requires a stable --request-key.");
  const { posts, issues } = await manifest(file, true);
  if (issues.length) throw new InputError(issues);
  const drafts = await plan(client, product, posts);
  if (values.apply !== true) return { data: { preview: true, drafts }, text: "Preview only. Nothing saved or published.\n" + JSON.stringify(drafts, null, 2) };
  const saved: string[] = [];
  for (const draft of drafts) {
    try {
      await client.writeDraft(product.id, draft.id, "POST", hash([request, draft.key]), draft.body);
      saved.push(draft.id);
    } catch {
      throw new UserError("Cloud import stopped. Confirmed draft IDs: " + (saved.join(", ") || "none") + ". Retry identical JSON and request key to reconcile; no local fallback.");
    }
  }
  return { data: { preview: false, drafts: saved }, text: "Cloud drafts saved (" + saved.length + "). Nothing published.\n" + saved.join("\n") };
}
