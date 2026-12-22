/** What Tentacle keeps from GitHub about one product. Times are in milliseconds. */
export type MergedPr = { title: string; url: string; at: number };
export type IssueSpan = { opened: number; closed: number | null };
export type BuildRun = { at: number; result: "passed" | "failed" | "not-started" };
export type RepoData = {
  repo: string; branch: string | null; fetchedAt: number; openPrs: number; openIssues: number;
  merged: MergedPr[]; /** Merged PRs are complete from here on. */ mergedSince: number;
  issues: IssueSpan[]; issuesSince: number; releases: { name: string; at: number }[];
  builds: BuildRun[]; /** GitHub's own words when it refuses to start checks. */ blocked: string | null;
};
export type WorkKind = "feature" | "fix" | "chore" | "other";

/** "https://github.com/me/app.git" becomes "me/app". Anything that is not a plain GitHub repo is null. */
export function repoName(url: string | null): string | null {
  const [, owner, name] = /^(?:https?:\/\/(?:www\.)?github\.com\/|git@github\.com:)([\w-]+)\/([\w.-]+?)(?:\.git)?\/?$/i.exec(url?.trim() ?? "") ?? [];
  return owner && name && !/^\.+$/.test(name) ? `${owner}/${name}` : null;
}

const prefix = /^(\w+)(?:\([^)]*\))?!?:\s*/;
const chores = ["chore", "refactor", "docs", "test", "tests", "build", "ci", "perf", "style", "revert"];

/** Goes by the "feat:" or "fix:" at the start of the title. Titles without one are not guessed at. */
export function workKind(title: string): WorkKind {
  const type = prefix.exec(title.trim())?.[1].toLowerCase();
  if (type === "feat" || type === "feature") return "feature";
  if (type === "fix" || type === "hotfix") return "fix";
  return type && chores.includes(type) ? "chore" : "other";
}

/** "feat(ui): new header (#12)" becomes "New header". */
export function plainTitle(title: string) {
  const words = title.trim().replace(prefix, "").replace(/\s*\(#\d+\)$/, "").trim() || title.trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The version in "chore: bump version to 2.5.10". */
export const bumpedVersion = (title: string) => /\bbump(?:s|ed)?\b.*?\bversion\b.*?\bv?(\d+\.\d+(?:\.\d+)*)/i.exec(title)?.[1] ?? null;
