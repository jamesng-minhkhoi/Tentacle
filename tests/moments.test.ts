import { describe, expect, test } from "bun:test";
import { commitMoments, describeCommit, isFixMoment, tagMoments, releaseName } from "@/lib/moments";

describe("moments from git", () => {
  test("keeps new things and fixes, in plain words", () => {
    expect(describeCommit("feat: add Remix")).toBe("You shipped Remix");
    expect(describeCommit("feat(queue)!: drag posts to reorder")).toBe("New: drag posts to reorder");
    expect(describeCommit("fix: fix the clock")).toBe("You fixed the clock");
    expect(describeCommit("fix(ui): menu closes twice")).toBe("Fixed: menu closes twice");
  });

  test("ignores everything else", () => {
    for (const s of ["chore: bump", "docs: readme", "wip", "", "feature list", "feat:"]) expect(describeCommit(s)).toBeNull();
  });

  test("parses log lines with their source and time", () => {
    expect(commitMoments("abc\x1f100\x1ffeat: add Remix\ndef\x1f90\x1fchore: x\n")).toEqual([
      { source: "commit abc", name: "You shipped Remix", text: "You shipped Remix", at: 100_000 },
    ]);
  });

  test("keeps recent tags only", () => {
    expect(tagMoments("v2\x1f200\nv1\x1f100\n", 150_000).map((m) => m.source)).toEqual(["tag v2"]);
  });

  test("tells fix moments apart from features and releases", () => {
    expect(isFixMoment("You fixed the clock")).toBe(true);
    expect(isFixMoment("Fixed: menu closes twice")).toBe(true);
    expect(isFixMoment("You shipped Remix")).toBe(false);
    expect(isFixMoment("New: drag posts to reorder")).toBe(false);
    expect(isFixMoment("You released v2")).toBe(false);
  });
});

test("a release reads without its prefix and number", () => {
  expect(releaseName("New: new Home header (#1761) (#1770)")).toBe("New Home header");
  expect(releaseName("You released v1.2")).toBe("You released v1.2");
});
