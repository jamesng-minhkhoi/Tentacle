import { blanksIn } from "./blanks";
import { byteLength, copiesWords, countNames, directionKinds, inventedNumber, maxPostBytes, namesProduct, tokens, type Checked, type DirectionKind } from "./remix-rules";
import type { Learned } from "./types";

/** What we accept back from Claude. Anything that breaks a rule is refused with the reason, and asked for once more. */
export type Lesson = Pick<Learned, "part" | "text">;
export type Fact = { words: string; from: string };
export type RawPost = { parts: string[]; asks: Record<string, string>; hook: string | null };
export type DirectionReply = { posts: Record<DirectionKind, RawPost>; facts: Fact[]; learned: Lesson[] };
export type LineReply = { lines: string[]; hooks: (string | null)[]; learned: Lesson[] };
export type LookReply = { line: string; pictureId: string | null };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const str = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const no = (problem: string) => ({ ok: false as const, problem });
/** Short enough for a first glance. The form only warns, so a few more are let through than asked for. */
const longestFirst = 200;

/** A hook name is kept only when it matches the saved list. Wrong names are dropped, never saved. */
function validHook(value: unknown, hooks: string[] | undefined): string | null {
  const named = str(value).toLowerCase();
  if (!named || !hooks?.length) return null;
  return hooks.find((h) => h.trim().toLowerCase() === named) ?? null;
}

function readLessons(value: unknown): Lesson[] {
  return list(value).flatMap((raw): Lesson[] => {
    if (!isRecord(raw) || (raw.part !== "context" && raw.part !== "rule")) return [];
    const text = str(raw.text).slice(0, 200);
    return text ? [{ part: raw.part, text }] : [];
  }).slice(0, 2);
}

/** `known` is everything the owner or their connected data really said. */
export type Truth = { source: string; known: string; productName: string; hooks?: string[] };

function wordsProblem(text: string, { source, known }: Truth): string | null {
  if (!text) return "a part was empty";
  if (byteLength(text) > maxPostBytes) return `a part was longer than ${maxPostBytes} bytes`;
  if (/(?:https?:\/\/|www\.)\S/i.test(text)) return "a post had a link";
  if (copiesWords(source, text)) return "a post copied a sentence from the example instead of only its structure";
  const number = inventedNumber(text, known);
  return number ? `a post used the number ${number}, which nobody gave you. Use a [blank] or no number` : null;
}

function readPost(raw: unknown, hooks: string[] | undefined): RawPost {
  const { parts, asks, hook } = isRecord(raw) ? raw : {};
  return {
    parts: list(parts).map(str),
    asks: Object.fromEntries(list(asks).flatMap((a) => (isRecord(a) && str(a.blank) && str(a.question) ? [[str(a.blank).replace(/[[\]]/g, "").trim(), str(a.question).slice(0, 120)]] : []))),
    hook: validHook(hook, hooks),
  };
}

function postProblem({ parts }: RawPost, needed: number, truth: Truth): string | null {
  if (parts.length !== needed) return `a post had ${parts.length} parts instead of ${needed}`;
  if (needed > 1 && Array.from(parts[0]).length > longestFirst) return "a first part was too long. Keep it under 150 characters";
  if (blanksIn(...parts).length > 6) return "a post had more than 6 blanks";
  return parts.map((p) => wordsProblem(p, truth)).find(Boolean) ?? null;
}

/** At most one of the three may name the product, once, at the end. */
function plugProblem(posts: RawPost[], name: string): string | null {
  const naming = posts.filter((p) => namesProduct(p.parts.join("\n"), name));
  if (naming.length > 1) return "more than one post named the product. At most one may";
  const [post] = naming;
  if (!post) return null;
  if (post.parts.slice(0, -1).some((p) => namesProduct(p, name))) return "the product was named before the last part";
  return countNames(post.parts.at(-1) ?? "", name) > 1 ? "the product was named more than once" : null;
}

export function checkDirections(reply: unknown, truth: Truth & { needed: number; memory: string[]; /** The owner gave details of their own, so nothing has to stay blank. */ told: boolean; /** They asked for something else, so naming the product is their call. */ steered: boolean }): Checked<DirectionReply> {
  if (!isRecord(reply)) return no("there was no answer");
  const posts = Object.fromEntries(directionKinds.map((kind) => [kind, readPost(reply[kind], truth.hooks)])) as Record<DirectionKind, RawPost>;
  const all = directionKinds.map((kind) => posts[kind]);
  for (const post of all) {
    const problem = postProblem(post, truth.needed, truth);
    if (problem) return no(problem);
  }
  if (!truth.told && !blanksIn(...posts.moment.parts).length) return no("the moment told a story the owner never told you. Put [blanks] where the real details go");
  const plug = truth.steered ? null : plugProblem(all, truth.productName);
  if (plug) return no(plug);
  if (new Set(all.map((p) => p.parts.join("\n").toLowerCase())).size !== all.length) return no("two posts were the same");
  const words = all.flatMap((p) => p.parts).join("\n");
  const facts = list(reply.facts).flatMap((f) => (isRecord(f) && str(f.words) && words.includes(str(f.words)) && truth.memory.includes(str(f.from)) ? [{ words: str(f.words), from: str(f.from) }] : []));
  return { ok: true, value: { posts, facts: facts.slice(0, 2), learned: readLessons(reply.learned) } };
}

/** Two more first lines for a picked post. They may use its blanks, but never add one. */
export function checkLines(reply: unknown, truth: Truth & { current: string; blanks: string[] }): Checked<LineReply> {
  const lines = isRecord(reply) ? [str(reply.first), str(reply.second)] : [];
  if (lines.length !== 2) return no("there were no first lines");
  for (const line of lines) {
    const problem = wordsProblem(line, truth) ?? (Array.from(line).length > longestFirst ? "a first line was too long. Keep it under 150 characters" : null);
    if (problem) return no(problem);
    if (blanksIn(line).some((b) => !truth.blanks.includes(b))) return no("a first line had a blank that is not in the post");
    if (namesProduct(line, truth.productName) && !namesProduct(truth.current, truth.productName)) return no("a first line named the product");
  }
  if (new Set([truth.current, ...lines].map((l) => tokens(l).join(" "))).size !== 3) return no("two first lines were the same");
  const hooks = isRecord(reply) ? [validHook(reply.firstHook, truth.hooks), validHook(reply.secondHook, truth.hooks)] : [null, null];
  return { ok: true, value: { lines, hooks, learned: readLessons(isRecord(reply) ? reply.learned : []) } };
}

const nonSpaced = /[\u3040-\u30ff\u3400-\u9fff\u0e00-\u0eff\u1780-\u17ff]/;
const compact = (text: string) => text.replace(/[\s。、！？.,!?「」『』()（）"']+/g, "").toLowerCase();

/** The words for a quote card must already be in the post. */
export function checkLook(reply: unknown, { post, pictureIds }: { post: string; pictureIds: string[] }): Checked<LookReply> {
  const line = isRecord(reply) ? str(reply.line) : "";
  const pictureId = isRecord(reply) ? str(reply.pictureId) || null : null;
  if (!line || Array.from(line).length > 200) return no("the card had no words, or too many");
  const fromPost = nonSpaced.test(line) ? compact(post).includes(compact(line)) : (() => {
    const said = new Set(tokens(post));
    return tokens(line).every((t) => said.has(t));
  })();
  if (!fromPost) return no("the card used words that are not in the post");
  if (blanksIn(line).length) return no("the card had a blank in it");
  if (pictureId && !pictureIds.includes(pictureId)) return no("it chose a picture that does not exist");
  return { ok: true, value: { line, pictureId } };
}

const line = { type: "string", minLength: 1 };
const object = (properties: Record<string, object>, optional: string[] = []) =>
  ({ type: "object", additionalProperties: false, required: Object.keys(properties).filter((k) => !optional.includes(k)), properties });
const learned = { type: "array", maxItems: 2, items: object({ part: { type: "string", enum: ["context", "rule"] }, text: line }) };

export const replySchemas = {
  direction: (needed: number) => object({
    ...Object.fromEntries(directionKinds.map((kind) => [kind, object({ parts: { type: "array", minItems: needed, maxItems: needed, items: line }, asks: { type: "array", items: object({ blank: line, question: line }) }, hook: { type: "string" } }, ["hook"])])),
    facts: { type: "array", maxItems: 2, items: object({ words: line, from: line }) }, learned,
  }),
  hook: () => object({ first: line, second: line, firstHook: { type: "string" }, secondHook: { type: "string" }, learned }, ["firstHook", "secondHook"]),
  look: () => object({ line, pictureId: { type: "string" } }, ["pictureId"]),
};
