import type { MemoryPart } from "@/lib/types";

type PartSpec = { add: string; hint: string; placeholder: string; evidence: string; max: number };

/** What each part is called when adding to it, and the line shown under what you add by hand. */
export const parts: Record<MemoryPart, PartSpec> = {
  context: { add: "Something true", hint: "A fact about the product. Posts can rely on it.", placeholder: "Runs locally, on your Mac", evidence: "You added this", max: 300 },
  never: { add: "Never say", hint: "Something posts should never claim or say on any channel.", placeholder: "Never invent a user number", evidence: "You added this", max: 300 },
  voice: { add: "How it sounds", hint: "One habit in your writing.", placeholder: "Short sentences, never hype", evidence: "You added this", max: 300 },
  "voice-example": { add: "A post you wrote", hint: "Paste it exactly as you posted it.", placeholder: "Paste a post you wrote", evidence: "You wrote this", max: 2000 },
  hook: { add: "Add a hook", hint: "A first line or title shape that fits.", placeholder: "Like “A real number, then what happened”", evidence: "You added this", max: 300 },
  rule: { add: "Add a rule", hint: "A rule for how this product posts.", placeholder: "Like “No links in the first post”", evidence: "You added this", max: 300 },
  place: { add: "Add a subreddit", hint: "A subreddit to consider posting in.", placeholder: "r/cats", evidence: "You added this", max: 40 },
};

export const isPart = (value: unknown): value is MemoryPart => typeof value === "string" && Object.hasOwn(parts, value);
