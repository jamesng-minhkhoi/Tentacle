import { describe, expect, test } from "bun:test";
import { checkPost, countLinks, countText, serviceLabel } from "@/lib/threads-limits";

const picture = (mime: string, bytes?: number) => ({ file: "a", mime, width: 1, height: 1, bytes });
const link = "https://a.co";

describe("Threads limits", () => {
  test("counts UTF-8 bytes, not characters", () => {
    expect(countText("threads", "abc")).toBe(3);
    expect(countText("threads", "ế")).toBe(3);
    expect(countText("threads", "🐙")).toBe(4);
    expect(countText("twitter", "🐙")).toBe(1);
  });
  test("500 bytes pass, 501 do not", () => {
    expect(checkPost("threads", "a".repeat(500), [])).toEqual([]);
    expect(checkPost("threads", "a".repeat(498) + "ế", [])).toEqual([{ field: "caption", text: "1 too many for Threads. The limit is 500." }]);
  });
  test("5 links pass, 6 do not, and repeats count", () => {
    expect(countLinks(`${link} ${link} www.b.co`)).toBe(3);
    expect(checkPost("threads", Array(5).fill(link).join(" "), [])).toEqual([]);
    expect(checkPost("threads", Array(6).fill(link).join("\n"), [])[0].text).toBe("Threads allows 5 links. This has 6.");
  });
  test("JPG and PNG up to 8 MB", () => {
    const max = 8 * 1024 * 1024;
    expect(checkPost("threads", "", [picture("image/png", max), picture("image/jpeg")])).toEqual([]);
    expect(checkPost("threads", "", [picture("image/png", max + 1)])[0].text).toContain("8 MB");
    expect(checkPost("threads", "", [picture("image/webp")])[0].field).toBe("media");
  });
});

test("other services", () => {
  for (const [service, max] of [["twitter", 280], ["linkedin", 3000], ["instagram", 2200], ["tiktok", 2200]] as const) {
    expect(checkPost(service, "a".repeat(max), [picture("image/webp")])).toEqual([]);
    expect(checkPost(service, "a".repeat(max + 1), [picture("image/webp")])).toHaveLength(1);
  }
  expect(checkPost("instagram", "hi", [])[0].field).toBe("media");
  expect(checkPost("mastodon", "a".repeat(9999), [])).toEqual([]);
  expect(serviceLabel("mastodon")).toBe("Mastodon");
});
