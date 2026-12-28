import type { Format } from "./types";

/** The starter formats Tentacle ships with, best evidence first. Example posts are made up to show the shape, not real results. */
export const starterFormats: Format[] = [
  {
    id: "starter-thread", name: "Thread with a list", type: "thread", channel: "threads", hasImage: false, source: "starter", createdAt: 1,
    example: "check less. what can wait until Friday:\n1. yesterday's likes\n2. your store page\n\nlook when you can act on it.",
    why: "A plain first line says who it is for, then a short list gives them something to keep.",
  },
  {
    id: "starter-apps", name: "Four apps I use", type: "apps", channel: "threads", hasImage: true, source: "starter", createdAt: 2,
    example: "4 apps that help me get through a day of building",
    why: "A picture of apps people know, with one they don’t.",
  },
  {
    id: "starter-build-in-public", name: "Maker story", type: "build-in-public", channel: "threads", hasImage: false, source: "starter", createdAt: 3,
    example: "3 people left this week. one told me why, and it wasn’t the price.",
    why: "One real number and what happened behind it.",
  },
  {
    id: "starter-question", name: "One question", type: "question", channel: "threads", hasImage: false, source: "starter", createdAt: 4,
    example: "what do you do in the first ten minutes after you ship?",
    why: "A narrow question anyone in the same spot can answer in a line.",
  },
  {
    id: "starter-confession", name: "Honest confession", type: "confession", channel: "threads", hasImage: false, source: "starter", createdAt: 5,
    example: "I rewrote my landing page again. it was easier than telling people it exists.",
    why: "Admits something most people hide, then says the real reason out loud.",
  },
  {
    id: "starter-screenshot", name: "Screenshot, one line", type: "screenshot", channel: "threads", hasImage: true, source: "starter", createdAt: 6,
    example: "this screen took three tries.",
    why: "The picture does the explaining, so the words only have to make you look.",
  },
  {
    id: "starter-opinion", name: "Unpopular opinion", type: "opinion", channel: "threads", hasImage: false, source: "starter", createdAt: 7,
    example: "you don’t need more features. you need ten people who’d miss it.",
    why: "Takes a clear side in the first line, then gives one concrete reason.",
  },
  {
    id: "starter-reddit-question", name: "Real question", type: "question", channel: "reddit", hasImage: false, source: "starter", createdAt: 8,
    example: "[a question people can answer from experience]",
    why: "Likely helps",
  },
  {
    id: "starter-reddit-video", name: "Show it in a video", type: "screenshot", channel: "reddit", hasImage: false, source: "starter", createdAt: 9,
    example: "[a short clip of one thing the app does]",
    why: "Likely helps",
  },
  {
    id: "starter-reddit-result", name: "Show a result", type: "build-in-public", channel: "reddit", hasImage: false, source: "starter", createdAt: 10,
    example: "[a real number, and what got you there]",
    why: "Weak evidence",
  },
  {
    id: "starter-x-question", name: "One question", type: "question", channel: "x", hasImage: false, source: "starter", createdAt: 11,
    example: "What do you check before you ship?", why: "Not studied",
  },
  {
    id: "starter-x-build-in-public", name: "Show a result", type: "build-in-public", channel: "x", hasImage: false, source: "starter", createdAt: 12,
    example: "[a real number] and what changed", why: "Not studied",
  },
  {
    id: "starter-x-opinion", name: "Unpopular opinion", type: "opinion", channel: "x", hasImage: false, source: "starter", createdAt: 13,
    example: "[your view] because [one reason]", why: "Not studied",
  },
  {
    id: "starter-youtube-screenshot", name: "Show one thing", type: "screenshot", channel: "youtube", hasImage: false, source: "starter", createdAt: 14,
    example: "Show the first step in action", why: "Not studied",
  },
  {
    id: "starter-youtube-build-in-public", name: "Before and after", type: "build-in-public", channel: "youtube", hasImage: false, source: "starter", createdAt: 15,
    example: "What changed after one small fix", why: "Not studied",
  },
  {
    id: "starter-youtube-question", name: "Answer a question", type: "question", channel: "youtube", hasImage: false, source: "starter", createdAt: 16,
    example: "How do you get started?", why: "Not studied",
  },
];
