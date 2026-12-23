import type { Format } from "./types";

/** The Threads formats Tentacle ships with, best evidence first. Example posts are made up to show the shape, not real results. */
export const starterFormats: Format[] = [
  {
    id: "starter-thread", name: "Thread with a list", type: "thread", hasImage: false, source: "starter", createdAt: 1,
    example: "check less. what can wait until Friday:\n\n1. yesterday's likes\n2. your store page\n\nlook when you can act on it.",
    why: "A plain first line says who it is for, then a short list gives them something to keep.",
  },
  {
    id: "starter-apps", name: "Four apps I use", type: "apps", hasImage: true, source: "starter", createdAt: 2,
    example: "4 apps that help me get through a day of building",
    why: "A picture of apps people know, with one they don’t.",
  },
  {
    id: "starter-build-in-public", name: "Maker story", type: "build-in-public", hasImage: false, source: "starter", createdAt: 3,
    example: "3 people left this week. one told me why, and it wasn’t the price.",
    why: "One real number and what happened behind it.",
  },
  {
    id: "starter-question", name: "One question", type: "question", hasImage: false, source: "starter", createdAt: 4,
    example: "what do you do in the first ten minutes after you ship?",
    why: "A narrow question anyone in the same spot can answer in a line.",
  },
  {
    id: "starter-confession", name: "Honest confession", type: "confession", hasImage: false, source: "starter", createdAt: 5,
    example: "I rewrote my landing page again. it was easier than telling people it exists.",
    why: "Admits something most people hide, then says the real reason out loud.",
  },
  {
    id: "starter-screenshot", name: "Screenshot, one line", type: "screenshot", hasImage: true, source: "starter", createdAt: 6,
    example: "this screen took three tries.",
    why: "The picture does the explaining, so the words only have to make you look.",
  },
  {
    id: "starter-opinion", name: "Unpopular opinion", type: "opinion", hasImage: false, source: "starter", createdAt: 7,
    example: "you don’t need more features. you need ten people who’d miss it.",
    why: "Takes a clear side in the first line, then gives one concrete reason.",
  },
];
