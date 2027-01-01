import { describe, expect, test } from "bun:test";
import { nextStep, resultNotes } from "@/features/publishing/result";
import { blankAt, blanksIn, cleanAnswer, fillBlanks, pieces, questionFor } from "@/lib/blanks";
import { evidence } from "@/lib/format-evidence";
import { titleFrom } from "@/lib/post-title";
import { median, resultOf, verdictOf, type MetricDay } from "@/lib/post-result";
import { firstPartTip, splitPoint, splitText } from "@/lib/post-tips";
import { starterFormats } from "@/lib/starter-formats";
import { findIssues, fromParts, outgoing, partsOf, tidyParts } from "@/lib/thread";
import { isEvening, slotName, slotPart } from "@/lib/time-labels";
import type { Post, PostPart } from "@/lib/types";

const part = (text: string): PostPart => ({ text, media: [] });
const words = "this week I stopped checking [what you stopped checking]. here is what I saw:";

describe("blanks", () => {
  test("are found once each, in order, and one word in brackets is not one", () => {
    expect(blanksIn(words, "1. [the first thing] and [what you stopped checking] [sic]")).toEqual(["what you stopped checking", "the first thing"]);
    expect(pieces(words).map((p) => p.blank ?? null)).toEqual([null, "what you stopped checking", null]);
    expect(blankAt(words, words.indexOf("stopped checking]"))).toBe("what you stopped checking");
    expect(blankAt(words, 3)).toBeNull();
  });

  test("an answer fits the sentence and can't make a new blank", () => {
    expect(fillBlanks(words, { "what you stopped checking": "installs every hour." })).toBe("this week I stopped checking installs every hour. here is what I saw:");
    expect(fillBlanks(words, { constructor: "x" })).toBe(words);
    expect(blanksIn(cleanAnswer("[all of it]"))).toEqual([]);
    expect(questionFor("what you lost")).toBe("What goes here: what you lost?");
  });
});

describe("threads", () => {
  const parts = [part("one"), part("two"), part("three")];
  test("keep their parts, and lose empty ones", () => {
    expect(partsOf(fromParts(parts))).toEqual(parts);
    expect(tidyParts([part("one"), part("  ")])).toEqual([part("one")]);
    expect(tidyParts([part(""), part("")])).toHaveLength(1);
    expect(outgoing(parts, true).map((p) => p.text)).toEqual(["one\n\ntwo\n\nthree"]);
  });

  test("each channel says what stops it", () => {
    expect(findIssues("threads", parts, false)).toEqual([]);
    expect(findIssues("linkedin", parts, false)[0].kind).toBe("thread");
    expect(findIssues("linkedin", parts, true)).toEqual([]);
    expect(findIssues("twitter", [part("one"), part("a".repeat(300))], false)[0]).toMatchObject({ kind: "over", part: 1, used: 300, limit: 280 });
  });

  test("a long first part gets one tip and a good place to split", () => {
    expect(firstPartTip("short")).toBeNull();
    expect(firstPartTip("a".repeat(200))?.firm).toBe(false);
    expect(firstPartTip("a".repeat(400))?.firm).toBe(true);
    const long = "a first line that says it\n\nand then the rest of it";
    expect(splitText(long, splitPoint(long) ?? 0)).toEqual(["a first line that says it", "and then the rest of it"]);
    expect(splitPoint("nowhere to split this one")).toBeNull();
  });
});

describe("results after three days", () => {
  const day = 86_400_000;
  const now = Date.parse("2026-12-21T19:00Z");
  const post = (id: string, ago: number, likes?: number): Post => ({
    id, groupId: id, productId: "p", channelId: "a", title: "", caption: "", media: [], more: [], joined: false, formatName: null, state: "published", bufferPostId: null,
    dueAt: null, sentAt: now - ago * day, error: null, url: null, metrics: likes === undefined ? {} : { likes }, metricsAt: 1, createdAt: 0,
  });
  const others = Array.from({ length: 12 }, (_, i) => post(`o${i}`, 5 + i, 17));

  test("waits three days, and never shows a number nobody reported", () => {
    expect(resultOf(post("new", 2, 9), others, [], now)).toBeNull();
    expect(resultOf(post("quiet", 4), others, [], now)).toBeNull();
  });

  test("compares with the middle of the last posts, once there are enough", () => {
    expect(resultOf(post("me", 3, 34), others, [], now)).toEqual({ count: 34, normal: 17, of: 12, atThreeDays: false });
    expect(resultOf(post("me", 3, 34), others.slice(0, 3), [], now)).toMatchObject({ normal: null, of: 4 });
    const saved: MetricDay[] = [{ postId: "me", day: "2026-12-21", metrics: { likes: 30 } }];
    expect(resultOf(post("me", 3, 34), others.slice(0, 3), saved, now)).toMatchObject({ count: 30, atThreeDays: true });
    expect(median([5, 1, 3, 100])).toBe(4);
  });

  test("says it in words, with one next step", () => {
    expect(verdictOf({ count: 34, normal: 17 })).toEqual({ title: "This post got twice as many likes and replies as your normal post.", better: true });
    expect(verdictOf({ count: 5, normal: 17 }).better).toBe(false);
    expect(verdictOf({ count: 5, normal: null }).title).toBe("Too early to tell.");
    expect(resultNotes({ count: 1, normal: null, of: 4, atThreeDays: true })[1]).toBe("You have 4 posts so far. After 10, Tentacle can say what’s normal for you.");
    expect(resultNotes({ count: 1, normal: 2, of: 12, atThreeDays: false })[0]).toContain("so far");
    expect(nextStep(true, false, "f 1", "/s").next).toEqual({ label: "Write another like this", href: "/s/queue?compose=new&format=f%201" });
    expect(nextStep(true, true, "f", "/s").next.label).toBe("Try a different format");
  });
});

test("times read the way people say them", () => {
  const now = Date.parse("2026-12-17T08:00Z");
  const at = Date.parse("2026-12-18T18:30Z");
  expect([slotName(at, now, "UTC"), slotPart(at, now, "UTC"), isEvening(at, "UTC")]).toEqual(["Tomorrow, 18:30", "tomorrow evening", true]);
  expect(isEvening(Date.parse("2026-12-18T21:00Z"), "UTC")).toBe(false);
});

test("every starter says what it is and why, and its numbers say what they count", () => {
  for (const f of starterFormats) expect(evidence[f.id]?.reason).toBeTruthy();
  for (const e of Object.values(evidence)) if (e.numbers) expect(e.numbers).toContain("not installs");
});

describe("formats", () => {
  test("seven Threads starters, one per type, plus Reddit starters that fit in 500 bytes", () => {
    const threads = starterFormats.filter((f) => f.channel === "threads");
    const reddit = starterFormats.filter((f) => f.channel === "reddit");
    expect(new Set(threads.map((f) => f.type)).size).toBe(7);
    expect(reddit.map((f) => f.name)).toEqual(["Real question", "Show it in a video", "Show a result"]);
    for (const f of starterFormats) expect(f.id.startsWith("starter-") && Buffer.byteLength(f.example) <= 500).toBe(true);
  });
});

test("an edited post gets a new title, unless its title came from elsewhere", async () => {
  const { retitle } = await import("@/lib/post-title");
  expect(titleFrom("\n\nfirst line\nsecond")).toBe("first line");
  const long = "a long first line that keeps going well past the sixty characters a list has room for";
  expect(retitle({ title: titleFrom(long), caption: long }, "new words")).toBe("new words");
  expect(retitle({ title: "Launch day", caption: long }, "new words")).toBe("Launch day");
});
