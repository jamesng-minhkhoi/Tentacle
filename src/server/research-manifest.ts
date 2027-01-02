import { languageCode } from "@/lib/languages";
import { exampleText } from "@/lib/composer";
import type { Format, FormatPart, FormatType, MemoryItem } from "@/lib/types";
import { UserError } from "./action";
import { readInput } from "./read-input";
import { uniqueFields } from "./manifest";

type ObjectRow = Record<string, unknown>;
type Evidence = { kind: "post" | "group-rule"; url: string; checked: string; note: string };
const types = ["thread", "apps", "question", "confession", "build-in-public", "screenshot", "opinion"] as const;
const fail = (msg: string) => new UserError("Research manifest: " + msg);
const object = (v: unknown, allowed: string[]): ObjectRow => {
  if (!v || typeof v !== "object" || Array.isArray(v) || Object.keys(v).some(k => !allowed.includes(k))) throw fail("unexpected fields.");
  return v as ObjectRow;
};
const str = (v: unknown, max: number) => {
  if (typeof v !== "string" || !v.trim() || v !== v.trim() || v.length > max) throw fail("missing or oversized text.");
  return v;
};
const list = (v: unknown, min: number, max: number) => {
  if (!Array.isArray(v) || v.length < min || v.length > max) throw fail("invalid list length.");
  return v as unknown[];
};
function id(v: unknown) {
  const s = str(v, 80);
  if (!/^fb-research-[a-z0-9][a-z0-9-]{2,64}$/.test(s)) throw fail("use a new fb-research- identifier.");
  return s;
}
function lang(v: unknown) {
  const raw = str(v, 30), code = languageCode(raw);
  if (!code || code !== raw) throw fail("use a valid canonical language label, e.g. vi or en.");
  return code;
}
function sourceUrl(v: unknown, kind: Evidence["kind"]) {
  try {
    const u = new URL(str(v, 300));
    if (u.protocol !== "https:" || !["www.facebook.com", "facebook.com"].includes(u.hostname) || u.username || u.password || u.port || u.search || u.hash) throw fail("use clean Facebook source links.");
    const group = /^\/groups\/[a-zA-Z0-9._-]+(?:\/(?:about|rules))?\/?$/;
    const post = /^\/groups\/[a-zA-Z0-9._-]+\/(?:posts|permalink)\/[a-zA-Z0-9_-]+\/?$/;
    if (!(kind === "post" ? post : group).test(u.pathname)) throw fail("use a direct group post or About/rules source.");
    return "https://www.facebook.com" + u.pathname.replace(/\/$/, "") + "/";
  } catch { throw fail("invalid Facebook source permalink."); }
}
function evidence(value: unknown, requirePost: boolean) {
  const items = list(value, 1, 20).map(v => {
    const r = object(v, ["kind", "url", "checked", "note"]);
    if (r.kind !== "post" && r.kind !== "group-rule") throw fail("source kind must be post or group-rule.");
    const checked = str(r.checked, 10), parsed = new Date(checked + "T00:00:00Z");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(checked) || !Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0,10) !== checked || parsed.getTime() > Date.now()) throw fail("invalid observation date.");
    return { kind: r.kind, url: sourceUrl(r.url, r.kind), checked, note: str(r.note, 600) };
  });
  if (new Set(items.map(s => s.url)).size !== items.length || requirePost && !items.some(s => s.kind === "post")) throw fail("a format needs distinct observed sources and at least one real post permalink.");
  return JSON.stringify({ method: "facebook-group-research", sources: items });
}
function parts(value: unknown): FormatPart[] {
  return list(value, 1, 8).map((v, i) => {
    const r = object(v, ["label", "hint", "example"]);
    return { id: "part-" + (i + 1), place: "Part 1", label: str(r.label, 60), hint: str(r.hint, 160), example: str(r.example, 500) };
  });
}
function format(value: unknown, createdAt: number): Format {
  const r = object(value, ["id", "name", "type", "language", "why", "parts", "sources", "visual"]);
  if (typeof r.type !== "string" || !types.includes(r.type as FormatType)) throw fail("unknown format type.");
  if (r.visual !== "screenshots" && r.visual !== "video" && r.visual !== "either") throw fail("specify screenshots, video or either.");
  const parsed = parts(r.parts), language = lang(r.language);
  return { id: id(r.id), name: str(r.name, 60), type: r.type as FormatType, channel: "facebook", example: exampleText(parsed),
    why: str(r.why, 700) + " | Visual: " + r.visual, hasImage: true, source: evidence(r.sources,true), createdAt, parts: parsed,
    edited: true, languages: [language], examples: null };
}
function rule(value: unknown, productId: string, createdAt: number): MemoryItem {
  const r = object(value, ["id", "language", "text", "sources"]);
  return { id: productId + ":" + id(r.id), productId, part: "rule", channel: "facebook", text: str(r.text, 1000), evidence: evidence(r.sources,false),
    languages: [lang(r.language)], scope: null, hours: null, createdAt };
}
export type ResearchPlan = { formats: Format[]; rules: MemoryItem[] };
export async function researchManifest(file: string, productId: string): Promise<ResearchPlan> {
  let raw: unknown;
  try { const text = new TextDecoder("utf-8",{fatal:true}).decode(await readInput(file)); raw = JSON.parse(text); uniqueFields(text); }
  catch { throw fail("provide valid UTF-8 JSON in a regular file."); }
  const r = object(raw, ["version","formats","rules"]);
  if (r.version !== 1) throw fail("expected version 1.");
  const now = Date.now();
  const formats = list(r.formats,0,30).map(v => format(v,now)), rules = list(r.rules,0,50).map(v => rule(v,productId,now));
  const ids = [...formats, ...rules].map(v => v.id);
  if (!ids.length || new Set(ids).size !== ids.length) throw fail("empty list or duplicate research IDs.");
  return { formats, rules };
}
