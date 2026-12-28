"use server";
import { maxOwnNumber, maxStory } from "@/lib/maker-numbers";
import { maxSteering, roundNames } from "@/lib/remix-rules";
import type { Learned, RemixRoundName, RemixSession, Result, Story } from "@/lib/types";
import { act, UserError } from "@/server/action";
import { listMemory, saveMemory, setMemoryRemoved } from "@/server/db/create";
import { answerBlank, changeLearned, finishRemix, pickVariant, setRemixLanguage, startRemix, tellStory, writeRound } from "@/server/remix";

/** Actions are open endpoints, so nothing about the arguments is taken for granted. */
function id(value: unknown): string {
  if (typeof value !== "string" || !value || value.length > 200) throw new UserError("That isn't here anymore. Reload the page.");
  return value;
}
function roundName(value: unknown): RemixRoundName {
  const found = roundNames.find((r) => r === value);
  if (!found) throw new UserError("That round doesn't exist.");
  return found;
}
function learnedText(value: unknown): string {
  const text = typeof value === "string" ? value.trim().slice(0, 200) : "";
  if (!text) throw new UserError("Write something, or remove it.");
  return text;
}

export async function begin(productId: string, formatId: string, assetId: string | null, language?: string | null): Promise<Result<RemixSession>> {
  return act(() => startRemix(id(productId), id(formatId), assetId ? id(assetId) : null, language ?? null));
}

export async function changeLanguage(sessionId: string, language: string): Promise<Result<RemixSession>> {
  return act(() => setRemixLanguage(id(sessionId), id(language)));
}

export async function write(sessionId: string, round: RemixRoundName, steering: string | null): Promise<Result<RemixSession>> {
  return act(() => writeRound(id(sessionId), roundName(round), typeof steering === "string" ? steering.trim().slice(0, maxSteering) || null : null));
}

export async function pick(sessionId: string, round: RemixRoundName, variantId: string): Promise<Result<RemixSession>> {
  return act(() => pickVariant(id(sessionId), roundName(round), id(variantId)));
}

const words = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

/** What really happened. The options are written from these words and nothing else. */
export async function tell(sessionId: string, story: Story): Promise<Result<RemixSession>> {
  return act(() => {
    const text = words(story.text, maxStory);
    if (!text) throw new UserError("Write a sentence first.");
    const number = words(story.number, maxOwnNumber) || null;
    return tellStory(id(sessionId), { number, source: number ? words(story.source, 100) || null : null, text });
  });
}

export async function fillBlank(sessionId: string, blank: string, answer: string): Promise<Result<RemixSession>> {
  return act(() => answerBlank(id(sessionId), id(blank), typeof answer === "string" ? answer : ""));
}

export async function finish(sessionId: string, wordsOnly: boolean): Promise<Result<string>> {
  return act(() => finishRemix(id(sessionId), Boolean(wordsOnly)));
}

const lesson = (item: Learned | null): Learned | null =>
  item && { part: item.part === "context" ? "context" : "rule", text: learnedText(item.text), evidence: String(item.evidence).slice(0, 100) };

export async function saveLearned(sessionId: string, from: Learned | null, to: Learned | null): Promise<Result<RemixSession>> {
  return act(() => changeLearned(id(sessionId), lesson(from), lesson(to)));
}

/** Fixes or removes something that was saved before this remix. */
export async function changeKnown(productId: string, memoryId: string, change: { text: string } | { removed: boolean }): Promise<Result> {
  return act(async () => {
    if ("removed" in change) await setMemoryRemoved(id(memoryId), Boolean(change.removed));
    else {
      const item = (await listMemory(id(productId))).find((m) => m.id === memoryId);
      if (!item) throw new UserError("That isn't saved anymore.");
      await saveMemory({ ...item, text: learnedText(change.text), evidence: "You fixed this" });
    }
    return undefined;
  });
}
