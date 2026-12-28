import "server-only";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createClient, type Client, type InValue } from "@libsql/client";
import { languageOf } from "@/lib/languages";
import { dataDir } from "../paths";
import { migrations } from "./schema";

type Holder = { tentacleDb?: { dir: string; ready: Promise<Client> } };
const holder = globalThis as Holder;
const languagesMigration = 11;

async function backfillPostLanguages(client: Client) {
  const { rows } = await client.execute("SELECT id, caption, more FROM post WHERE language IS NULL");
  for (const row of rows) {
    const more = JSON.parse(String(row.more ?? "[]")) as { text?: string }[];
    const lang = languageOf([String(row.caption ?? ""), ...more.map((p) => p.text ?? "")].join("\n"));
    if (lang) await client.execute({ sql: "UPDATE post SET language = ? WHERE id = ? AND language IS NULL", args: [lang, String(row.id)] });
  }
}

async function open(dir: string): Promise<Client> {
  const client = createClient({ url: pathToFileURL(join(dir, "tentacle.db")).href, timeout: 5_000 });
  await client.execute("PRAGMA journal_mode = WAL");
  const version = async () => Number((await client.execute("PRAGMA user_version")).rows[0]?.[0] ?? 0);
  const start = await version();
  for (let i = start; i < migrations.length; i++) {
    try { await client.batch([...migrations[i], `PRAGMA user_version = ${i + 1}`], "write"); } catch (error) {
      // The app and the command can start together. Whoever comes second finds this step already done.
      if (await version() <= i) throw error;
    }
  }
  if (start < languagesMigration && await version() >= languagesMigration) await backfillPostLanguages(client);
  return client;
}

/** One connection per process. It survives hot reload, and follows TENTACLE_DATA_DIR in tests. */
export function db(): Promise<Client> {
  const dir = dataDir();
  if (holder.tentacleDb?.dir !== dir) {
    const ready = open(dir);
    ready.catch(() => { holder.tentacleDb = undefined; });
    holder.tentacleDb = { dir, ready };
  }
  return holder.tentacleDb.ready;
}

export type Row = Record<string, unknown>;

export async function all(sql: string, args: InValue[] = []): Promise<Row[]> {
  const { rows } = await (await db()).execute({ sql, args });
  return rows as unknown as Row[];
}

export const one = async (sql: string, args: InValue[] = []): Promise<Row | null> => (await all(sql, args))[0] ?? null;

/** Returns how many rows changed, so callers can detect a lost race. */
export async function run(sql: string, args: InValue[] = []): Promise<number> {
  return (await (await db()).execute({ sql, args })).rowsAffected;
}

export const newId = () => randomUUID();
export const json = <T>(value: unknown): T => JSON.parse(String(value)) as T;
export const text = (value: unknown) => (value === null || value === undefined ? null : String(value));
export const num = (value: unknown) => (value === null || value === undefined ? null : Number(value));
