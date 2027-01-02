import "server-only";
import { languageCode } from "@/lib/languages";
import { InputError, readInput, type Problem } from "./read-input";

const invalid = (message: string) => new InputError([{ path: "file", code: "manifest", message }]);

async function stdin() {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > 1024 * 1024) throw invalid("Use at most 1 MB.");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

// JSON.parse keeps the last duplicate field. Check decoded member names before using the result.
export function uniqueFields(text: string) {
  const stack: Set<string>[] = [];
  for (const [token] of text.matchAll(/"(?:[^"\\]|\\.)*"\s*:?|[{}]/g)) {
    if (token === "{") stack.push(new Set());
    if (token === "}") stack.pop();
    if (!token.endsWith(":")) continue;
    const name = JSON.parse(token.slice(0, -1)) as string;
    if (stack.at(-1)?.has(name)) throw invalid(`Duplicate field “${name}”.`);
    stack.at(-1)?.add(name);
  }
}

type Fields = Record<string, unknown>;
function fields(raw: unknown, allowed: string[], path: string, issues: Problem[]): Fields {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    issues.push({ path, code: "object", message: "Expected an object." });
    return {};
  }
  for (const name of Object.keys(raw)) if (!allowed.includes(name)) issues.push({ path: `${path}.${name}`, code: "unknown", message: "Unknown field." });
  return raw as Fields;
}

const words = (v: unknown, max: number): v is string => typeof v === "string" && !!v.trim() && v.length <= max;
function list(value: unknown, min: number, max: number, path: string, issues: Problem[]): unknown[] {
  if (Array.isArray(value) && value.length >= min && value.length <= max) return value;
  issues.push({ path, code: "list", message: `Expected ${min} to ${max} entries.` });
  return [];
}

function part(raw: unknown, path: string, issues: Problem[]) {
  const { text, assets = [] } = fields(raw, ["text", "assets"], path, issues);
  const files = list(assets, 0, 20, path + ".assets", issues).map((file, i) => {
    const at = `${path}.assets[${i}]`;
    const { id, alt } = fields(file, ["id", "alt"], at, issues);
    if (!words(id, 100) || !/^[\w-]{4,}$/.test(id)) issues.push({ path: at, code: "id", message: "Expected an asset ID." });
    if (alt !== undefined && !words(alt, 1000)) issues.push({ path: at, code: "alt", message: "Use 1 to 1000 characters." });
    return { id: id as string, alt: alt as string | undefined };
  });
  if (typeof text !== "string" || text.length > 20000 || (!text.trim() && !files.length)) issues.push({ path, code: "text", message: "Provide text up to 20000 characters or an attachment with empty text." });
  return { text: text as string, assets: files };
}

function validKey(value: unknown) {
  return words(value, 200) && value === value.trim() ? value : "";
}

function postChannels(p: Fields, at: string, issues: Problem[], draftOnly: boolean) {
  const channels = list(draftOnly ? (p.channels ?? []) : p.channels, draftOnly ? 0 : 1, draftOnly ? 0 : 100, at + ".channels", issues);
  if (draftOnly && p.join === true) issues.push({ path: at, code: "join", message: "Cloud drafts do not select or join publishing channels." });
  if (!channels.every(c => words(c, 200)) || new Set(channels).size !== channels.length) issues.push({ path: at, code: "channels", message: "Use distinct channel names or IDs." });
  if (p.join !== undefined && typeof p.join !== "boolean") issues.push({ path: at, code: "join", message: "Expected a boolean." });
  return channels;
}

function post(raw: unknown, i: number, keys: Set<string>, issues: Problem[], draftOnly: boolean) {
  const path = `posts[${i}]`;
  const start = issues.length;
  const p = fields(raw, ["key","channels","join","language","format","hook","parts"], path, issues);
  const key = validKey(p.key);
  const at = key || path;
  for (const issue of issues.slice(start)) issue.path = issue.path.replace(path, () => at);
  if (!key || keys.has(key)) issues.push({ path: at, code: "key", message: "Use a unique key of 1 to 200 characters without surrounding spaces." });
  keys.add(key);
  const channels = postChannels(p, at, issues, draftOnly);
  if (p.language !== undefined && (!words(p.language, 100) || !languageCode(p.language))) issues.push({ path: at, code: "language", message: "Invalid language." });
  for (const [name,max] of [["format",80],["hook",240]] as const) {
    if (p[name] !== undefined && !words(p[name],max)) issues.push({ path: at, code: name, message: `Use 1 to ${max} characters.` });
  }
  const parts = list(p.parts, 1, 20, at + ".parts", issues).map((v,j) => part(v, `${at}.parts[${j}]`, issues));
  return { key, channels: channels as string[], join: p.join === true, language: p.language as string | undefined,
    formatName: p.format as string | undefined, hook: p.hook as string | undefined, parts };
}

export async function manifest(file: string, draftOnly = false) {
  const bytes = file === "-" ? await stdin() : await readInput(file);
  let raw: unknown;
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    raw = JSON.parse(text);
    uniqueFields(text);
  } catch (error) {
    if (error instanceof InputError) throw error;
    throw invalid("Expected UTF-8 JSON.");
  }
  const issues: Problem[] = [];
  const root = fields(raw, ["version","posts"], "file", issues);
  if (root.version !== 1) throw invalid("Expected version 1.");
  const keys = new Set<string>();
  const posts = list(root.posts, 1, 30, "posts", issues).flatMap((v, i) => {
    const before = issues.length;
    const entry = post(v, i, keys, issues, draftOnly);
    return issues.length === before ? [entry] : [];
  });
  return { posts, issues };
}
