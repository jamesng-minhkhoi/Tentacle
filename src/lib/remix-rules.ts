import { blanksIn } from "./blanks";
import type { FormatType, Learned, RemixRoundName, RemixSession } from "./types";

/** Pure rules for Remix that every step shares. What Claude is asked is in remix-prompt.ts, what is accepted back in remix-reply.ts. */
export const roundNames: RemixRoundName[] = ["direction", "hook", "look"];
export const maxPostBytes = 500;
export const maxSteering = 400;

export const formatTypes: Record<FormatType, string> = {
  thread: "Thread", apps: "Four apps", question: "Question", confession: "Confession", "build-in-public": "Build in public", screenshot: "Screenshot", opinion: "Opinion",
};
export const isFormatType = (value: unknown): value is FormatType => typeof value === "string" && Object.hasOwn(formatTypes, value);

/** A maker story starts from something that really happened, so the owner is asked first. */
export const asksStory = (type: FormatType) => type === "build-in-public";

export type LookKind = "text" | "picture" | "card-light" | "card-dark";
export type Checked<T> = { ok: true; value: T } | { ok: false; problem: string };

/** The same three directions every time, so they are easy to compare. */
export const directions = {
  moment: { name: "A moment", why: "Something that happened to you" },
  routine: { name: "A routine", why: "Something to copy" },
  lesson: { name: "A lesson", why: "Advice that stands alone" },
} as const;
export type DirectionKind = keyof typeof directions;
export const directionKinds = Object.keys(directions) as DirectionKind[];

/** "Something that happened to you. 4 short answers to give" */
export function directionWhy(kind: DirectionKind, parts: string[], productName: string): string {
  const blanks = blanksIn(...parts).length;
  const next = blanks ? `${blanks} short ${blanks === 1 ? "answer" : "answers"} to give` : namesProduct(parts.join("\n"), productName) ? `Names ${productName} once, no link` : "Ready as it is";
  return `${directions[kind].why}. ${next}`;
}

/** Threads counts UTF-8 bytes for emoji and accents, so the limit is checked in bytes. */
export const byteLength = (text: string) => new TextEncoder().encode(text).length;

export const tokens = (text: string) => text.toLowerCase().replace(/[’']/g, "").match(/[\p{L}\p{N}]+/gu) ?? [];

export const countNames = (text: string, name: string) => {
  const [words, wanted] = [tokens(text).join(" "), tokens(name).join(" ")];
  if (!wanted) return 0;
  // Non-spaced scripts (Japanese, Chinese, Thai) keep a whole clause in one token, so check substring there.
  if (/[\u3040-\u30ff\u3400-\u9fff\u0e00-\u0eff\u1780-\u17ff]/.test(text)) return text.toLowerCase().split(name.toLowerCase()).length - 1;
  return ` ${words.replaceAll(" ", "  ")} `.split(` ${wanted.replaceAll(" ", "  ")} `).length - 1;
};
export const namesProduct = (text: string, name: string) => countNames(text, name) > 0;

/** True when the text repeats a run of words from the post it learns from. */
export function copiesWords(source: string, text: string, run = 7): boolean {
  const from = tokens(source);
  if (from.length < run) return false;
  const seen = new Set(from.slice(0, from.length - run + 1).map((_, i) => from.slice(i, i + run).join(" ")));
  const to = tokens(text);
  return to.some((_, i) => i + run <= to.length && seen.has(to.slice(i, i + run).join(" ")));
}

const digits = (text: string) => text.replace(/[^\d]/g, "").replace(/^0+(?=\d)/, "");
const counted = /^\s*(?:people|person|users?|customers?|sales?|installs?|downloads?|subscribers?|followers?|likes?|replies|views?|reviews?|dollars|bucks|percent|times as)\b/i;

/** The first number in the text that nobody gave us. Small counts like "three things" or "3 things" and list numbers are fine. */
export function inventedNumber(text: string, known: string): string | null {
  const given = new Set((known.match(/\d[\d.,:]*/g) ?? []).map(digits));
  const body = text.replace(/^\s*\d+[.)]\s/gm, "");
  for (const m of body.matchAll(/([$€£]?)(\d[\d.,:]*)(\s?%|k\b)?/gi)) {
    const value = digits(m[2]);
    const plain = !m[1] && !m[3] && /^\d+[.,]?$/.test(m[2]) && Number(value) <= 10 && !counted.test(body.slice(m.index + m[0].length));
    if (!plain && !given.has(value)) return m[0].trim();
  }
  return null;
}

/** The line people see first, and everything after it. Preserve any list below the opener. */
export function firstLineOf(text: string, isThread: boolean): { line: string; rest: string } {
  const at = text.indexOf("\n");
  if (at > 0) return { line: text.slice(0, at).trim(), rest: text.slice(at) };
  if (isThread) return { line: text, rest: "" };
  const sentence = /^.*?[.!?。！？](?=\s*\S)/.exec(text);
  return sentence ? { line: sentence[0], rest: text.slice(sentence[0].length) } : { line: text, rest: "" };
}

const lookLessons: Record<LookKind, string> = {
  text: "Plain words, no picture", picture: "Show the real product next to the words",
  "card-light": "Quote cards on a light background", "card-dark": "Quote cards on a dark background",
};
export const learnedFromLook = (look: string | undefined): Learned | null =>
  look && Object.hasOwn(lookLessons, look) ? { part: "rule", text: lookLessons[look as LookKind], evidence: "from round 3" } : null;

/** Adds what is new, comparing words only so the same lesson isn't listed twice. */
export function mergeLearned(current: Learned[], added: Learned[], known: string[] = []): Learned[] {
  const key = (text: string) => tokens(text).join(" ");
  const seen = new Set([...current.map((l) => l.text), ...known].map(key));
  const fresh = added.filter((l) => { const k = key(l.text); if (seen.has(k)) return false; seen.add(k); return true; });
  return [...current, ...fresh];
}

export const pickedOf = (session: RemixSession, round: RemixRoundName) => {
  const found = session.rounds.find((r) => r.name === round);
  return found?.variants.find((v) => v.id === found.pickedId) ?? null;
};
