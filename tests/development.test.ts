import { expect, mock, test } from "bun:test";
import { columnTicks } from "@/components/shared/chart-scale";
import { buildStat, issueStat, mergedPerWeek, mergedStat, shipped, versionStat, workSplit } from "@/features/development/summary";
import { bumpedVersion, plainTitle, repoName, workKind, type RepoData } from "@/lib/repo";

mock.module("server-only", () => ({}));
const { readBuilds } = await import("@/server/github");

const now = new Date(2026, 11, 23, 12).getTime();
const ago = (days: number) => now - days * 86_400_000;
const pr = (title: string, days: number) => ({ title, url: `https://github.com/me/app/pull/${title.length}${days}`, at: ago(days) });
const data = (part: Partial<RepoData> = {}): RepoData => ({
  repo: "me/app", branch: "main", fetchedAt: now, openPrs: 0, openIssues: 0, merged: [], mergedSince: ago(92), issues: [], issuesSince: ago(92),
  releases: [], builds: [], blocked: null, ...part,
});

test("only plain GitHub repos are read", () => {
  expect(repoName("https://github.com/me/my-app.git")).toBe("me/my-app");
  expect(repoName("git@github.com:me/app.git")).toBe("me/app");
  for (const bad of [null, "", "https://gitlab.com/me/app", "https://github.com/me", "https://github.com/me/app/pulls", "https://github.com/me/..", "https://github.com.evil.com/me/app"]) expect(repoName(bad)).toBeNull();
});

test("titles say what kind of work it was, without guessing", () => {
  expect(["feat(ui): x", "fix!: x", "chore: x", "docs: x", "Update things"].map(workKind)).toEqual(["feature", "fix", "chore", "chore", "other"]);
  expect(plainTitle("feat(ui): new header (#12)")).toBe("New header");
  expect(bumpedVersion("chore: bump version to 2.5.9 and restore limits")).toBe("2.5.9");
  expect(bumpedVersion("fix: version label")).toBeNull();
});

test("version bumps stand in for releases, under their own name", () => {
  const bumps = data({ merged: [pr("chore: bump version to 1.1", 1), pr("feat: search", 3), pr("chore: bump version to 1.0", 40)] });
  expect(versionStat(bumps, now)).toMatchObject({ label: "New versions, 30 days", value: "1", note: "Same as the 30 days before" });
  expect(versionStat(data({ ...bumps, releases: [{ name: "v2", at: ago(2) }] }), now)).toMatchObject({ label: "Releases, 30 days", value: "1" });
  expect(versionStat(data(), now).value).toBeNull();
  expect(shipped(bumps, 5)).toMatchObject([{ title: "Search", version: "1.1" }]);
});

test("a feature with no version after it has none", () => {
  expect(shipped(data({ merged: [pr("feat: search", 1), pr("chore: bump version to 1.0", 4)] }), 5)[0].version).toBeNull();
});

test("weeks count back from today and skip what was not read", () => {
  const merged = [pr("feat: a", 0), pr("fix: b", 6), pr("fix: c", 7)];
  expect(mergedPerWeek(data({ merged }), now).map((w) => w.value)).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2]);
  expect(mergedPerWeek(data({ merged, mergedSince: ago(20) }), now)).toHaveLength(2);
  expect(mergedStat(data({ merged }), now)).toMatchObject({ value: "2", note: "1 more than last week", tone: "up" });
});

test("fewer open issues is good news", () => {
  const issues = [{ opened: ago(30), closed: ago(2) }, { opened: ago(20), closed: ago(1) }, { opened: ago(3), closed: null }, { opened: ago(3), closed: ago(2) }];
  expect(issueStat(data({ openIssues: 4, issues }), now)).toMatchObject({ value: "4", note: "1 fewer than last week", tone: "up" });
});

test("the split adds up, and unlabelled work only shows when there is some", () => {
  const merged = [pr("feat: a", 1), pr("feat: b", 1), pr("fix: c", 1), pr("chore: d", 1), pr("feat: old", 60)];
  expect(workSplit(data({ merged }), now, 30).map((r) => r.text)).toEqual(["50%", "25%", "25%"]);
  expect(workSplit(data({ merged: [...merged, pr("Tidy", 1)] }), now, 30).at(-1)).toMatchObject({ label: "Not labelled", value: 1 });
});

const suite = (conclusion: string, at: string, steps = 3, message = "") => ({ conclusion, createdAt: at, workflowRun: { id: "1" }, checkRuns: { nodes: conclusion === "FAILURE" ? [{ steps: { totalCount: steps }, annotations: { nodes: message ? [{ message }] : [] } }] : [] } });

test("checks GitHub never started are not counted as failures", () => {
  const read = readBuilds([{ committedDate: "", checkSuites: { nodes: [
    suite("FAILURE", "2026-12-22T10:00Z", 0, "recent account payments have failed"), suite("SUCCESS", "2026-12-21T10:00Z"), suite("FAILURE", "2026-12-21T09:00Z"), suite("CANCELLED", "2026-12-21T08:00Z"),
  ] } }]);
  expect(read.builds.map((b) => b.result)).toEqual(["not-started", "passed", "failed"]);
  expect(buildStat(data(read), now)).toMatchObject({ value: "50%", note: "Checks stopped: GitHub billing", tone: "down" });
});

test("once checks run again, the warning goes away", () => {
  const read = readBuilds([{ committedDate: "", checkSuites: { nodes: [suite("SUCCESS", "2026-12-22T11:00Z"), suite("FAILURE", "2026-12-22T10:00Z", 0, "payments")] } }]);
  expect(read.blocked).toBeNull();
  expect(buildStat(data(read), now)).toMatchObject({ value: "100%", note: "Nothing to compare last week" });
  expect(buildStat(data(), now)).toMatchObject({ value: null, note: "No checks ran this week" });
});

test("chart ticks are round and leave room on top", () => {
  expect(columnTicks(23)).toEqual([0, 10, 20, 30]);
  expect(columnTicks(0)).toEqual([0, 1, 2, 3]);
  expect(columnTicks(79)).toEqual([0, 50, 100, 150]);
});
