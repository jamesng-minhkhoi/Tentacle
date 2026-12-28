/** Loads places.json and avoid.json from a folder into Tentacle. Existing rows are left alone, so edits made in the app stay.
 *  Run with `bun run import-places <folder>`. */
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { db } from "../src/server/db";

const folder = process.argv[2];
if (!folder) {
  console.error("Usage: bun run import-places <folder with places.json and avoid.json>");
  process.exit(1);
}
const read = async (name: string) => JSON.parse(await readFile(join(folder, name), "utf8")) as Record<string, unknown>[];
const value = (v: unknown) => (typeof v === "string" || typeof v === "number" ? v : null);

const [places, skipped] = await Promise.all([read("places.json"), read("avoid.json")]);
const client = await db();
await client.batch(places.map((p) => ({
  sql: `INSERT OR IGNORE INTO place(id,name,url,submit_url,region,kind,cost,barrier,fits,audience,requirements,rules,best_format,priority,verified,checked)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  args: [value(p.id), value(p.name), value(p.url), value(p.submit_url), value(p.region), value(p.type), value(p.cost), value(p.barrier),
    JSON.stringify(p.fits), value(p.audience), value(p.requirements), value(p.rules), value(p.best_format), value(p.priority), value(p.verified), value(p.checked)],
})), "write");
await client.batch(skipped.map((s) => ({
  sql: "INSERT OR IGNORE INTO place_skip(id,name,url,reason) VALUES(?,?,?,?)",
  args: [createHash("sha1").update(String(s.name)).digest("hex").slice(0, 16), value(s.name), value(s.url), value(s.reason)],
})), "write");
const count = async (table: string) => Number((await client.execute(`SELECT count(*) FROM ${table}`)).rows[0]?.[0]);
process.stdout.write(`${await count("place")} places, ${await count("place_skip")} to skip\n`);
