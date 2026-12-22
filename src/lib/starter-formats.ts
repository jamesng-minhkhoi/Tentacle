import type { Format } from "./types";

/** The five Threads formats v1 ships with. Example posts are made up to show the shape, not real results. */
export const starterFormats: Format[] = [
  {
    id: "starter-question", name: "One specific question", type: "question", hasImage: false, source: "starter", createdAt: 1,
    example: "solo founders: what do you do in the first 20 minutes after you ship something?\n\nI refresh the dashboard like it owes me money. there has to be a better ritual.",
    why: "A narrow question is easy to answer, and your own answer goes first.",
  },
  {
    id: "starter-confession", name: "Honest confession", type: "confession", hasImage: false, source: "starter", createdAt: 2,
    example: "I rewrote my landing page again this week.\n\nnobody asked for it. I just didn’t want to do the scary part, which is telling people the app exists.",
    why: "Admits something most people hide, then says the real reason out loud.",
  },
  {
    id: "starter-build-in-public", name: "What I shipped today", type: "build-in-public", hasImage: false, source: "starter", createdAt: 3,
    example: "today I deleted the settings page.\n\nevery option on it was a decision I was too nervous to make for people. the app got simpler and so did my week.",
    why: "One small change and the lesson behind it, so there is a story and not just a changelog.",
  },
  {
    id: "starter-screenshot", name: "Screenshot plus one line", type: "screenshot", hasImage: true, source: "starter", createdAt: 4,
    example: "this screen took three tries. the version that worked is the one with the least on it.",
    why: "The picture does the explaining, so the words only have to make you look.",
  },
  {
    id: "starter-opinion", name: "Unpopular opinion", type: "opinion", hasImage: false, source: "starter", createdAt: 5,
    example: "unpopular opinion: you don’t need more features.\n\nyou need ten people who would be upset if you shut it down.",
    why: "Takes a clear side in the first line, then gives one concrete reason.",
  },
];
