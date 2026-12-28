import type { Asset, MemoryItem } from "./types";

export const kinds = { app: "App or website, for people", business: "Business software, for companies", game: "Game, for players" };
export type Kind = keyof typeof kinds;
export const isKind = (value: unknown): value is Kind => typeof value === "string" && Object.hasOwn(kinds, value);
export const builtIns = ["Never invent a person, story, quote or number", "Never claim to be the only, first or best"];
export const voiceExamplesNeeded = 5;

export type CustomTopic = { id: string; name: string };
export type Topic = CustomTopic & {
  help: string; prompt: string; question: string; hint: string; why: string; custom?: boolean;
};
function topic(id: string, name: string, help: string, prompt: string, question: string, hint: string, why: string): Topic {
  return { id, name, help, prompt, question, hint, why };
}

export function topicsFor(kind: Kind, product: string, custom: CustomTopic[] = []): Topic[] {
  const audience = topic("audience", "Who it’s for", "The people most likely to use it.", "Add a group of people",
    kind === "game" ? "Who would love this game?" : "Who is it for?", "Who would love it?", "Posts aim better with one kind of " + (kind === "game" ? "player" : "person"));
  const features = topic("features", "What it does", `Posts may say ${product} does these. One thing per line.`,
    `Add something ${product} does`, `What can you do with ${product}?`, "What does it do?", "A specific feature gives a post a subject");
  const middle = {
    app: [features],
    business: [
      topic("problem", "Problem it solves", "What is hard for customers today, in their words.", "Type the problem", "What is hard today?", "What is hard today?", "Posts for businesses start from a problem. Without one they list features."),
      topic("buyers", "Who buys and uses", "Who decides and who uses it every day.", "Add a buyer or user", "Who pays for it?", "Who buys it?", "Buyers and users may care about different things"),
      features,
      topic("proof", "Proof", "Results you can share.", "Add a result", "Any proof yet?", "A pilot, a number", "A pilot customer, a number or a quote"),
    ],
    game: [
      topic("play", "How you play", "What the player does.", "Add a move or mechanic", "How do you play?", "How do you play?", "Give players a feel for the controls"),
      topic("world", "Story and world", "The setting, characters and stakes.", "Add a story detail", "Where does it happen?", "Where is it set?", "A detail brings the world to life"),
      topic("contents", "What’s in it", "Levels, challenges and rewards.", "Add something in the game", "What can you discover?", "What’s inside?", "Show players what awaits them"), audience,
    ],
  };
  return [
    topic("about", "About", `What ${product} is, in plain words.`, `Add a fact about ${product}`, `What is ${product}?`, "What is it?", "A short description gives every post context"),
    ...middle[kind],
    topic("price", "Price and where", "What it costs and where to get it.", "Add a price or store", "Where can people get it?", "Price or store?", "Help people take the next step"),
    ...(kind === "app" ? [audience] : []),
    topic("never", "Don’t claim", "Every post is held to these. Not true, or not yet.", "Add something posts must not claim", "What must posts never claim?", "What isn’t true?", "Keep promises accurate"),
    topic("quotes", "What people said", "Reviews and messages you saved.", "Add a quote", `What have people said about ${product}?`, "Save a review", "A real quote makes a post believable"),
    ...custom.map(({ id, name }) => ({ ...topic(id, name, "One fact per line.", "Add a fact", `What should posts know about ${name}?`, "What’s true?", "Give the writer a specific detail"), custom: true })),
  ];
}

export type Line = MemoryItem & { topic: string; quote?: boolean };
export function knowledgeLines(items: MemoryItem[], assets: Asset[], topics: Topic[]): Line[] {
  const ids = new Set(topics.map(t => t.id));
  const quotes: MemoryItem[] = assets.filter(a => a.kind === "quote").map(a => ({
    id: a.id, productId: a.productId, part: "context", text: a.text ?? a.name, evidence: a.source,
    topic: a.topic ?? "quotes", channel: null, createdAt: a.createdAt, quote: true,
  }));
  return [...items.filter(m => m.part === "context" || m.part === "never"), ...quotes].map(m => {
    const key = m.part === "never" ? "never" : m.topic ?? "about";
    const topic = ids.has(key) ? key : "about";
    return { ...m, topic, part: topic === "never" ? "never" : "context" };
  });
}

/** The words in a "Never use: a, b." line, without the closing punctuation. */
export const toneWords = (value: string) => value.split(",").map(w => w.trim().replace(/[.;]+$/, "")).filter(Boolean);
