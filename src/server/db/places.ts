import "server-only";
import type { InValue } from "@libsql/client";
import { guessFits, type Filters, type Fit, type Place, type PlaceUse } from "@/lib/places";
import type { Module } from "@/lib/types";
import { all, json, num, one, text, type Row } from ".";

const toPlace = (r: Row): Place => ({
  id: String(r.id), name: String(r.name), url: String(r.url), submitUrl: text(r.submit_url), region: r.region as Place["region"],
  kind: r.kind as Place["kind"], cost: r.cost as Place["cost"], barrier: r.barrier as Place["barrier"], fits: json<Fit[]>(r.fits),
  audience: text(r.audience), requirements: text(r.requirements), rules: text(r.rules), bestFormat: text(r.best_format),
  priority: Number(r.priority), verified: String(r.verified), checked: text(r.checked),
});
const toUse = (r: Row): PlaceUse => ({
  placeId: String(r.place_id), productId: String(r.product_id), state: r.state as PlaceUse["state"], postedAt: num(r.posted_at),
  link: text(r.link), result: text(r.result), text: text(r.text),
});

const listed = "EXISTS (SELECT 1 FROM place_use u JOIN product p ON p.id = u.product_id AND p.removed_at IS NULL WHERE u.place_id = place.id)";
const order = `ORDER BY added DESC, priority, CASE verified WHEN 'official' THEN 0 WHEN 'secondhand' THEN 1 WHEN 'link' THEN 2 ELSE 3 END,
  CASE barrier WHEN 'none' THEN 0 WHEN 'low' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END, name COLLATE NOCASE`;

/** One screenful of places, and how many match in all. */
export async function findPlaces(f: Filters, limit: number) {
  const where = ["removed_at IS NULL"];
  const args: InValue[] = [];
  if (f.view === "mine") where.push(listed);
  for (const [column, value] of [["kind", f.kind], ["region", f.region], ["cost", f.cost]] as const) {
    if (value) { where.push(`${column} = ?`); args.push(value); }
  }
  for (const word of f.q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6)) {
    where.push("instr(lower(name || ' ' || url || ' ' || coalesce(audience,'') || ' ' || kind), ?) > 0");
    args.push(word);
  }
  const clause = `FROM place WHERE ${where.join(" AND ")}`;
  const [rows, count] = await Promise.all([all(`SELECT * ${clause} ${order} LIMIT ?`, [...args, limit]), one(`SELECT count(*) AS n ${clause}`, args)]);
  return { places: rows.map(toPlace), matches: Number(count?.n ?? 0) };
}

export async function getPlace(id: string) {
  const row = await one("SELECT * FROM place WHERE id = ? AND removed_at IS NULL", [id]);
  return row && toPlace(row);
}

export const listUses = async () => (await all("SELECT * FROM place_use")).map(toUse);
export async function getUse(placeId: string, productId: string) {
  const row = await one("SELECT * FROM place_use WHERE place_id = ? AND product_id = ?", [placeId, productId]);
  return row && toUse(row);
}

export async function placeTotals() {
  const row = await one("SELECT (SELECT count(*) FROM place WHERE removed_at IS NULL) AS places, (SELECT count(*) FROM place_skip) AS skipped");
  return { places: Number(row?.places ?? 0), skipped: Number(row?.skipped ?? 0) };
}

export async function listSkipped(q: string) {
  const rows = await all("SELECT id, name, url, reason FROM place_skip WHERE instr(lower(name || ' ' || reason), ?) > 0 ORDER BY rowid", [q.toLowerCase()]);
  return rows.map((r) => ({ id: String(r.id), name: String(r.name), url: text(r.url), reason: String(r.reason) }));
}

/** What each product is, so places that don't suit it can be told apart. */
export async function productFits(): Promise<Map<string, Fit[]>> {
  const rows = await all("SELECT id, fits, areas, knowledge_kind FROM product WHERE removed_at IS NULL");
  return new Map(rows.map((r) => [String(r.id), r.fits ? json<Fit[]>(r.fits) : guessFits(json<Module[]>(r.areas), String(r.knowledge_kind))]));
}
