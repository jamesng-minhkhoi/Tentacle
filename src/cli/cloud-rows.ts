import { isKind as isAssetKind } from "@/lib/asset-kinds";
import { isChannelName } from "@/lib/channels";
import { fitIds, kindLabels, regionLabels, costLabels, barrierLabels, type Fit, type Place, type PlaceUse } from "@/lib/places";
import { isKind as isTopicKind, type CustomTopic } from "@/lib/topics";
import type { Asset, Format, FormatPart, MemoryItem, Module, PostingHours } from "@/lib/types";
import { UserError } from "@/server/action";
import { row, type Row } from "./cloud-client";

const bad = () => new UserError("Cloud returned an invalid row.");
const text = (v: unknown) => { if (typeof v !== "string") throw bad(); return v; };
const optional = (v: unknown) => v === null || v === undefined ? null : text(v);
const number = (v: unknown) => { if (typeof v !== "number" || !Number.isFinite(v)) throw bad(); return v; };
const optionalNumber = (v: unknown) => v === null || v === undefined ? null : number(v);
const json = (v: unknown): unknown => { try { return JSON.parse(text(v)); } catch { throw bad(); } };
function array(v: unknown): unknown[] { if (!Array.isArray(v)) throw bad(); return v; }
const strings = (v: unknown) => array(json(v)).map(text);
const optionalStrings = (v: unknown) => v === null || v === undefined ? null : strings(v);
const flag = (v: unknown) => { if (v !== 0 && v !== 1) throw bad(); return v === 1; };
function choice<T extends string>(v: unknown, choices: readonly T[]): T {
  const s = text(v);
  if (!(choices as readonly string[]).includes(s)) throw bad();
  return s as T;
}
const modules = ["posts", "website", "mobile", "development", "revenue"] as const;
const parts = ["context", "never", "voice", "voice-example", "hook", "rule", "place"] as const;
const types = ["thread", "apps", "question", "confession", "build-in-public", "screenshot", "opinion"] as const;

export function product(r: Row) {
  const kind = isTopicKind(r.knowledge_kind) ? r.knowledge_kind : "app";
  return {
    id: text(r.id), slug: text(r.slug), name: text(r.name), siteUrl: optional(r.site_url),
    modules: strings(r.areas).map(v => choice<Module>(v, modules)), knowledgeKind: kind,
    languages: strings(r.languages), language: optional(r.language), createdAt: number(r.created_at),
    fits: r.fits === null ? null : strings(r.fits).map(v => choice<Fit>(v, fitIds)),
  };
}
export type CloudProduct = ReturnType<typeof product>;
export const topic = (r: Row): CustomTopic => ({ id: text(r.id), name: text(r.name) });

function hours(v: unknown): PostingHours | null {
  if (v === null || v === undefined) return null;
  const h = row(json(v));
  return { from: text(h.from), to: text(h.to), zone: optional(h.zone) };
}

export function memory(r: Row, productId: string): MemoryItem {
  return {
    id: text(r.id), productId, part: choice(r.part, parts), channel: isChannelName(r.channel) ? r.channel : null,
    text: text(r.text), evidence: text(r.evidence), topic: optional(r.topic), scope: optionalStrings(r.scope),
    languages: optionalStrings(r.languages), hours: hours(r.hours), createdAt: number(r.created_at),
  };
}

export function asset(r: Row, productId: string): Asset & { mediaAvailable: boolean; mediaSha256: string | null; mediaSize: number | null } {
  if (!isAssetKind(r.kind)) throw bad();
  return {
    id: text(r.id), productId, kind: r.kind, name: text(r.name), file: null,
    mime: optional(r.mime), width: optionalNumber(r.width), height: optionalNumber(r.height), text: optional(r.text),
    source: text(r.source), usedCount: number(r.used_count), createdAt: number(r.created_at),
    topic: optional(r.topic), language: optional(r.language), versionOf: optional(r.version_of), mediaAvailable: flag(r.media_available), mediaSha256: optional(r.media_sha256), mediaSize: optionalNumber(r.media_size),
  };
}

function formatParts(v: unknown): FormatPart[] | null {
  if (v === null || v === undefined) return null;
  return array(json(v)).map(value => {
    const p = row(value);
    return { id: text(p.id), place: text(p.place), label: text(p.label), hint: text(p.hint), example: text(p.example) };
  });
}

function examples(v: unknown): Format["examples"] {
  if (v === null || v === undefined) return null;
  return Object.fromEntries(Object.entries(row(json(v))).map(([lang, map]) => [
    lang, Object.fromEntries(Object.entries(row(map)).map(([id, value]) => [id, text(value)])),
  ]));
}

export function format(r: Row): Format {
  if (!isChannelName(r.channel)) throw bad();
  return {
    id: text(r.id), name: text(r.name), type: choice(r.type, types), channel: r.channel, example: text(r.example),
    why: text(r.why), hasImage: flag(r.has_image), source: text(r.source), createdAt: number(r.created_at),
    parts: formatParts(r.parts), edited: flag(r.edited), languages: optionalStrings(r.languages), examples: examples(r.examples),
  };
}

function placeUse(r: Row, productId: string): PlaceUse | null {
  if (r.state === null) return null;
  return { placeId: text(r.id), productId, state: choice(r.state, ["todo", "later", "posted"] as const),
    postedAt: optionalNumber(r.posted_at), link: optional(r.link), result: optional(r.result), text: optional(r.use_text) };
}
export function place(r: Row, productId: string): Place & { added: number; use: PlaceUse | null } {
  return {
    id: text(r.id), name: text(r.name), url: text(r.url), submitUrl: optional(r.submit_url),
    region: choice(r.region, Object.keys(regionLabels) as (keyof typeof regionLabels)[]),
    kind: choice(r.kind, Object.keys(kindLabels) as (keyof typeof kindLabels)[]),
    cost: choice(r.cost, Object.keys(costLabels) as (keyof typeof costLabels)[]),
    barrier: choice(r.barrier, Object.keys(barrierLabels) as (keyof typeof barrierLabels)[]),
    fits: strings(r.fits).map(v => choice<Fit>(v, fitIds)), audience: optional(r.audience),
    requirements: optional(r.requirements), rules: optional(r.rules), bestFormat: optional(r.best_format),
    priority: number(r.priority), verified: text(r.verified), checked: optional(r.checked), added: number(r.added), use: placeUse(r, productId),
  };
}
