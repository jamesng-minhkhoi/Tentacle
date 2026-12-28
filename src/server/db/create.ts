import "server-only";
import { isChannelName, type ChannelName } from "@/lib/channels";
import type { Asset, AssetKind, Format, FormatType, Learned, MemoryItem, MemoryPart, PostingHours, RemixSession } from "@/lib/types";
import { all, json, num, one, run, text, type Row } from ".";

const toAsset = (r: Row): Asset => ({
  topic: text(r.topic), language: text(r.language), versionOf: text(r.version_of),
  id: String(r.id), productId: String(r.product_id), kind: String(r.kind) as AssetKind, name: String(r.name), file: text(r.file), mime: text(r.mime),
  width: num(r.width), height: num(r.height), text: text(r.text), source: String(r.source), usedCount: Number(r.used_count), createdAt: Number(r.created_at),
});

export const listAssets = async (productId: string) =>
  (await all("SELECT * FROM asset WHERE product_id = ? AND removed_at IS NULL ORDER BY created_at DESC", [productId])).map(toAsset);

export async function getAsset(id: string) {
  const row = await one("SELECT * FROM asset WHERE id = ?", [id]);
  return row && toAsset(row);
}

export const saveAsset = (a: Asset) =>
  run(
    `INSERT INTO asset (id, product_id, kind, name, file, mime, width, height, text, source, used_count, language, version_of, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)
     ON CONFLICT(id) DO UPDATE SET kind=excluded.kind, name=excluded.name, text=excluded.text, used_count=excluded.used_count,
     language=CASE WHEN ? THEN excluded.language ELSE asset.language END,
     version_of=CASE WHEN ? THEN excluded.version_of ELSE asset.version_of END`,
    [a.id, a.productId, a.kind, a.name, a.file, a.mime, a.width, a.height, a.text, a.source, a.usedCount, a.language ?? null, a.versionOf ?? null, a.createdAt,
      Number(a.language !== undefined), Number(a.versionOf !== undefined)],
  );

export const setAssetLanguage = (id: string, language: string | null) => run("UPDATE asset SET language = ? WHERE id = ?", [language, id]);
export const setAssetVersionOf = (id: string, versionOf: string | null) => run("UPDATE asset SET version_of = ? WHERE id = ?", [versionOf, id]);
export const setAssetRemoved = (id: string, removed: boolean) => run("UPDATE asset SET removed_at = ? WHERE id = ?", [removed ? Date.now() : null, id]);
export const countAssetUse = (id: string) => run("UPDATE asset SET used_count = used_count + 1 WHERE id = ?", [id]);

const toChannel = (value: unknown): ChannelName | null => (isChannelName(value) ? value : null);

const toMemory = (r: Row): MemoryItem => ({
  topic: text(r.topic), scope: r.scope ? json<string[]>(r.scope) : null,
  languages: r.languages ? json<string[]>(r.languages) : null, hours: r.hours ? json<PostingHours>(r.hours) : null,
  id: String(r.id), productId: String(r.product_id), part: String(r.part) as MemoryPart, channel: toChannel(r.channel), text: String(r.text), evidence: String(r.evidence), createdAt: Number(r.created_at),
});

export const listMemory = async (productId: string) =>
  (await all("SELECT * FROM memory_item WHERE product_id = ? AND part != 'pass' AND removed_at IS NULL ORDER BY created_at", [productId])).map(toMemory);

export const saveMemory = (m: MemoryItem) =>
  run(
    `INSERT INTO memory_item (id, product_id, part, channel, text, evidence, created_at, scope, languages, hours) VALUES (?,?,?,?,?,?,?,?,?,?)
     ON CONFLICT(id) DO UPDATE SET text=excluded.text, evidence=excluded.evidence,
     scope=CASE WHEN ? THEN excluded.scope ELSE memory_item.scope END,
     languages=CASE WHEN ? THEN excluded.languages ELSE memory_item.languages END,
     hours=CASE WHEN ? THEN excluded.hours ELSE memory_item.hours END`,
    [m.id, m.productId, m.part, m.channel, m.text, m.evidence, m.createdAt,
      m.scope ? JSON.stringify(m.scope) : null, m.languages ? JSON.stringify(m.languages) : null, m.hours ? JSON.stringify(m.hours) : null,
      Number(m.scope !== undefined), Number(m.languages !== undefined), Number(m.hours !== undefined)],
  );

/** Upgrade only the original unedited starter text, preserving removals. */
export const insertMemoryIfMissing = (m: MemoryItem) =>
  run(
    `INSERT INTO memory_item (id, product_id, part, channel, text, evidence, created_at, scope, languages, hours) VALUES (?,?,?,?,?,?,?,?,?,?)
     ON CONFLICT(id) DO UPDATE SET evidence=excluded.evidence, scope=COALESCE(memory_item.scope, excluded.scope),
     hours=COALESCE(memory_item.hours, excluded.hours)
     WHERE memory_item.evidence='Starter' AND excluded.evidence!='Starter' AND memory_item.text=excluded.text
       AND memory_item.removed_at IS NULL AND excluded.channel='threads'`,
    [m.id, m.productId, m.part, m.channel, m.text, m.evidence, m.createdAt,
      m.scope ? JSON.stringify(m.scope) : null, m.languages ? JSON.stringify(m.languages) : null, m.hours ? JSON.stringify(m.hours) : null],
  );

export const setMemoryRemoved = (id: string, removed: boolean) => run("UPDATE memory_item SET removed_at = ? WHERE id = ?", [removed ? Date.now() : null, id]);

const toFormat = (r: Row): Format => ({
  id: String(r.id), name: String(r.name), type: String(r.type) as FormatType, channel: toChannel(r.channel) ?? "threads", example: String(r.example), why: String(r.why),
  parts: r.parts ? json<NonNullable<Format["parts"]>>(r.parts) : null, edited: Boolean(num(r.edited)),
  languages: r.languages ? json<string[]>(r.languages) : null, examples: r.examples ? json<NonNullable<Format["examples"]>>(r.examples) : null,
  hasImage: Boolean(num(r.has_image)), source: String(r.source), createdAt: Number(r.created_at),
});

export const listFormats = async () => (await all("SELECT * FROM format WHERE removed_at IS NULL ORDER BY created_at")).map(toFormat);

export async function getFormat(id: string) {
  const row = await one("SELECT * FROM format WHERE id = ?", [id]);
  return row && toFormat(row);
}

export const saveFormat = (f: Format) =>
  run(
    `INSERT INTO format (id, name, type, channel, example, why, has_image, source, created_at, parts, edited, languages, examples) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
     ON CONFLICT(id) DO UPDATE SET name=excluded.name, type=excluded.type, channel=excluded.channel, example=excluded.example, why=excluded.why, has_image=excluded.has_image,
       created_at=excluded.created_at, parts=excluded.parts, edited=excluded.edited,
       languages=CASE WHEN ? THEN excluded.languages ELSE format.languages END,
       examples=CASE WHEN ? THEN excluded.examples ELSE format.examples END
     WHERE format.edited=0 OR excluded.edited=1`,
    [f.id, f.name, f.type, f.channel, f.example, f.why, Number(f.hasImage), f.source, f.createdAt,
      f.parts ? JSON.stringify(f.parts) : null, Number(Boolean(f.edited)),
      f.languages ? JSON.stringify(f.languages) : null, f.examples ? JSON.stringify(f.examples) : null,
      Number(f.languages !== undefined), Number(f.examples !== undefined)],
  );

export const setFormatExamples = (id: string, examples: Record<string, Record<string, string>>) =>
  run("UPDATE format SET examples = ? WHERE id = ?", [JSON.stringify(examples), id]);

export const setFormatLanguages = (id: string, languages: string[] | null) =>
  run("UPDATE format SET languages = ? WHERE id = ?", [languages?.length ? JSON.stringify(languages) : null, id]);

export const setFormatRemoved = (id: string, removed: boolean) => run("UPDATE format SET removed_at = ? WHERE id = ?", [removed ? Date.now() : null, id]);

const readLessons = (value: unknown): Learned[] =>
  json<Array<{ part: string; text: string; evidence: string }>>(value).map((l) => ({
    ...l,
    part: l.part === "context" ? "context" : "rule",
  }));

const toRemix = (r: Row): RemixSession => ({
  id: String(r.id), productId: String(r.product_id), formatId: String(r.format_id), assetId: text(r.asset_id), rounds: json(r.rounds),
  learned: readLessons(r.learned), draftId: text(r.draft_id), brief: json(r.brief), createdAt: Number(r.created_at), updatedAt: Number(r.updated_at),
});

export async function getRemix(id: string) {
  const row = await one("SELECT * FROM remix_session WHERE id = ?", [id]);
  return row && toRemix(row);
}

export const saveRemix = (s: RemixSession) =>
  run(
    `INSERT INTO remix_session (id, product_id, format_id, asset_id, rounds, learned, draft_id, created_at, updated_at, brief) VALUES (?,?,?,?,?,?,?,?,?,?)
     ON CONFLICT(id) DO UPDATE SET rounds=excluded.rounds, learned=excluded.learned, draft_id=excluded.draft_id, brief=excluded.brief, updated_at=excluded.updated_at`,
    [s.id, s.productId, s.formatId, s.assetId, JSON.stringify(s.rounds), JSON.stringify(s.learned), s.draftId, s.createdAt, s.updatedAt, JSON.stringify(s.brief)],
  );
