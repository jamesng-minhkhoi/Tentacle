import type { Format } from "./types";

/**
 * What is known about each starter, from the format study in docs/prd/socials/content-generation/starter-formats.md.
 * It compares each post with the same account's normal post, and counts likes and replies, never installs.
 */
export type Evidence = { /** What you post, in a few words. */ what: string; /** One plain reason. */ reason: string; numbers?: string };

const counts = "That counts likes and replies, not installs.";
export const evidence: Record<string, Evidence> = {
  "starter-thread": { what: "A plain first line, then a short list", reason: "Did best for small app makers", numbers: `2.2 times a normal post. It won on 19 of 26 accounts. ${counts}` },
  "starter-apps": { what: "One picture of four apps, one line", reason: "Promising, but few accounts", numbers: `4.4 times a normal post, on 10 of only 12 accounts. ${counts}` },
  "starter-build-in-public": { what: "Something that happened to you, with a real number", reason: "Worth a test", numbers: `1.36 times a normal post, on 12 of 19 accounts. About the same as normal once a post’s age is taken into account. With a real number in it: 2.5 times, on 4 of 5 accounts. ${counts}` },
  "starter-question": { what: "Something people can answer in a line", reason: "Worth a test", numbers: `1.27 times a normal post, on 11 of 20 accounts. ${counts}` },
  "starter-confession": { what: "Something you got wrong", reason: "No result yet" },
  "starter-screenshot": { what: "One screen and what it took", reason: "No result yet" },
  "starter-opinion": { what: "Something you believe and others don’t", reason: "Often does worse than normal", numbers: `0.8 times a normal post. It won on 5 of 17 accounts. ${counts}` },
  "starter-reddit-question": { what: "", reason: "Likely helps" },
  "starter-reddit-video": { what: "", reason: "Likely helps" },
  "starter-reddit-result": { what: "", reason: "Weak evidence" },
  "starter-x-question": { what: "", reason: "Not studied" },
  "starter-x-build-in-public": { what: "", reason: "Not studied" },
  "starter-x-opinion": { what: "", reason: "Not studied" },
  "starter-youtube-screenshot": { what: "", reason: "Not studied" },
  "starter-youtube-build-in-public": { what: "", reason: "Not studied" },
  "starter-youtube-question": { what: "", reason: "Not studied" },
};

/** Saved posts have no study behind them, only the reason written when they were saved. */
export const evidenceFor = (format: Pick<Format, "id" | "why">, type: string): Evidence => evidence[format.id] ?? { what: type, reason: format.why };
