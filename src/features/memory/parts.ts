import type { MemoryPart } from "@/lib/types";

/** What each part is called when adding to it, and the line shown under what you add by hand. */
export const parts: Record<MemoryPart, { add: string; hint: string; evidence: string; max: number }> = {
  context: { add: "Something true", hint: "A fact about the product. Posts can rely on it.", evidence: "You added this", max: 300 },
  taste: { add: "How it posts", hint: "A preference every remix should follow.", evidence: "You added this", max: 300 },
  pick: { add: "A post you’d pick", hint: "Paste a post you like the feel of.", evidence: "You added this", max: 1000 },
  pass: { add: "A post you’d pass on", hint: "Paste a post that is not you.", evidence: "You added this", max: 1000 },
  voice: { add: "How you sound", hint: "One habit in your writing.", evidence: "You added this", max: 300 },
  "voice-example": { add: "Paste a post you wrote", hint: "Paste it exactly as you posted it.", evidence: "You wrote this", max: 2000 },
};
export const isPart = (value: unknown): value is MemoryPart => typeof value === "string" && Object.hasOwn(parts, value);
