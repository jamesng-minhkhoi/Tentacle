import "server-only";
import { execFile } from "node:child_process";
import { tmpdir } from "node:os";
import { promisify } from "node:util";
import type { BuildRun, IssueSpan, MergedPr, RepoData } from "@/lib/repo";
import { UserError } from "./action";

const exec = promisify(execFile);
const day = 86_400_000;
const historyDays = 92;
const buildDays = 14;

function explain(error: unknown): UserError {
  const { code, stderr = "", killed } = error as { code?: unknown; stderr?: string; killed?: boolean };
  if (code === "ENOENT") return new UserError("Tentacle reads GitHub through the GitHub command line app, gh, and it isn't installed on this Mac.");
  if (/auth login|HTTP 401|bad credentials/i.test(stderr)) return new UserError("GitHub is signed out. Open Terminal, run gh auth login, then try again.");
  if (/could not resolve to a repository/i.test(stderr)) return new UserError("GitHub can't find this product's repo, or your account can't open it.");
  if (/rate limit/i.test(stderr)) return new UserError("GitHub asked Tentacle to slow down. Try again in an hour.");
  return new UserError(killed ? "GitHub took too long to answer." : "Couldn't reach GitHub.");
}

/** Uses the login `gh` already has, so Tentacle never sees a token. Every query here only reads. */
async function ask<T>(repo: string, query: string, variables: Record<string, string>): Promise<T> {
  const [owner, name] = repo.split("/");
  const fields = Object.entries({ owner, name, ...variables }).flatMap(([key, value]) => ["-f", `${key}=${value}`]);
  try {
    const { stdout } = await exec(/*turbopackIgnore: true*/ process.env.TENTACLE_GH_BIN ?? "gh", ["api", "graphql", "--hostname", "github.com", "-f", `query=${query}`, ...fields],
      { cwd: tmpdir(), timeout: 30_000, maxBuffer: 8 * 1024 * 1024, env: { ...process.env, GH_PROMPT_DISABLED: "1", GH_NO_UPDATE_NOTIFIER: "1" } });
    const { repository } = (JSON.parse(stdout) as { data: { repository: T | null } }).data;
    if (!repository) throw new Error("No repository in the answer");
    return repository;
  } catch (error) {
    throw explain(error);
  }
}

type Page<T> = { nodes: T[]; pageInfo: { hasNextPage: boolean; endCursor: string | null } };

/** Reads pages, newest first, until one is older than `since`. Says how far back the list is complete. */
async function pages<T>(read: (after: Record<string, string>) => Promise<Page<T> | undefined>, at: (item: T) => number, since: number, max: number) {
  const items: T[] = [];
  let after: Record<string, string> = {};
  for (let i = 0; i < max; i++) {
    const page = await read(after);
    if (!page) break;
    items.push(...page.nodes);
    const last = page.nodes.at(-1);
    if (!last || !page.pageInfo.hasNextPage || !page.pageInfo.endCursor || at(last) < since) return { items, since };
    after = { after: page.pageInfo.endCursor };
  }
  const last = items.at(-1);
  return { items, since: last ? at(last) : since };
}

const info = "pageInfo { hasNextPage endCursor }";
const start = "query ($owner: String!, $name: String!, $after: String";
const inRepo = "repository(owner: $owner, name: $name)";
const recent = "first: 100, after: $after, orderBy: { field: UPDATED_AT, direction: DESC }";

type ApiPr = { title: string; url: string; mergedAt: string; updatedAt: string };
async function mergedPrs(repo: string, since: number) {
  const query = `${start}) { ${inRepo} { pullRequests(${recent}, states: MERGED) { ${info} nodes { title url mergedAt updatedAt } } } }`;
  const read = await pages<ApiPr>(async (after) => (await ask<{ pullRequests: Page<ApiPr> }>(repo, query, after)).pullRequests, (p) => Date.parse(p.updatedAt), since, 12);
  const merged: MergedPr[] = read.items.map((p) => ({ title: p.title, url: p.url, at: Date.parse(p.mergedAt) }));
  return { merged: merged.filter((p) => p.at >= read.since).sort((a, b) => b.at - a.at), mergedSince: read.since };
}

type ApiIssue = { createdAt: string; closedAt: string | null; updatedAt: string };
async function issues(repo: string, since: number) {
  const query = `${start}) { ${inRepo} { issues(${recent}) { ${info} nodes { createdAt closedAt updatedAt } } } }`;
  const read = await pages<ApiIssue>(async (after) => (await ask<{ issues: Page<ApiIssue> }>(repo, query, after)).issues, (i) => Date.parse(i.updatedAt), since, 4);
  const spans: IssueSpan[] = read.items.map((i) => ({ opened: Date.parse(i.createdAt), closed: i.closedAt ? Date.parse(i.closedAt) : null }));
  return { issues: spans, issuesSince: read.since };
}

type ApiCheck = { steps: { totalCount: number }; annotations: { nodes: { message: string }[] } };
type ApiCommit = { committedDate: string; checkSuites: { nodes: { conclusion: string | null; createdAt: string; workflowRun: { id: string } | null; checkRuns: { nodes: ApiCheck[] } }[] } };
type ApiBranch = { defaultBranchRef: { target: { history: Page<ApiCommit> } } | null };

/** A check GitHub refused to start is reported as failed, but has no steps. Counting it would blame the code. */
export function readBuilds(commits: ApiCommit[]): { builds: BuildRun[]; blocked: string | null } {
  const runs = commits.flatMap((c) => c.checkSuites.nodes).filter((s) => s.workflowRun).flatMap((suite): (BuildRun & { why: string | null })[] => {
    const at = Date.parse(suite.createdAt);
    const [check] = suite.checkRuns.nodes;
    if (suite.conclusion === "SUCCESS") return [{ at, result: "passed", why: null }];
    if (suite.conclusion === "FAILURE" && check?.steps.totalCount === 0) return [{ at, result: "not-started", why: check.annotations.nodes[0]?.message ?? "" }];
    return ["FAILURE", "TIMED_OUT", "STARTUP_FAILURE"].includes(suite.conclusion ?? "") ? [{ at, result: "failed", why: null }] : [];
  }).sort((a, b) => b.at - a.at);
  return { builds: runs.map(({ at, result }) => ({ at, result })), blocked: runs[0]?.why ?? null };
}

/** Build history is slow for GitHub to put together, so it is read two days at a time, side by side. */
async function builds(repo: string, now: number) {
  const query = `${start}, $since: GitTimestamp!, $until: GitTimestamp!) { ${inRepo} { defaultBranchRef { target { ... on Commit { history(first: 25, after: $after, since: $since, until: $until) { ${info} nodes { committedDate
    checkSuites(first: 12) { nodes { conclusion createdAt workflowRun { id } checkRuns(first: 1, filterBy: { conclusions: [FAILURE] }) { nodes { steps(first: 1) { totalCount } annotations(first: 1) { nodes { message } } } } } } } } } } } } }`;
  const size = 2 * day;
  const parts = await Promise.all(Array.from({ length: buildDays / 2 }, async (_, i) => {
    const until = now - i * size;
    const range = { since: new Date(until - size).toISOString(), until: new Date(until - 1000).toISOString() };
    return pages<ApiCommit>(async (after) => (await ask<ApiBranch>(repo, query, { ...range, ...after })).defaultBranchRef?.target.history, (c) => Date.parse(c.committedDate), until - size, 4);
  }));
  return readBuilds(parts.flatMap((p) => p.items));
}

type ApiNow = {
  open: { totalCount: number }; issues: { totalCount: number }; defaultBranchRef: { name: string } | null;
  releases: { nodes: { name: string | null; tagName: string; publishedAt: string | null; isDraft: boolean }[] };
};
async function rightNow(repo: string) {
  const found = await ask<ApiNow>(repo, `query ($owner: String!, $name: String!) { ${inRepo} { open: pullRequests(states: OPEN) { totalCount } issues(states: OPEN) { totalCount } defaultBranchRef { name }
    releases(first: 50, orderBy: { field: CREATED_AT, direction: DESC }) { nodes { name tagName publishedAt isDraft } } } }`, {});
  return {
    openPrs: found.open.totalCount, openIssues: found.issues.totalCount, branch: found.defaultBranchRef?.name ?? null,
    releases: found.releases.nodes.flatMap((r) => (r.publishedAt && !r.isDraft ? [{ name: r.tagName, at: Date.parse(r.publishedAt) }] : [])),
  };
}

export async function readRepo(repo: string): Promise<RepoData> {
  const now = Date.now();
  const since = now - historyDays * day;
  const [current, prs, spans, runs] = await Promise.all([rightNow(repo), mergedPrs(repo, since), issues(repo, since), builds(repo, now)]);
  return { repo, fetchedAt: now, ...current, ...prs, ...spans, ...runs };
}

/** When the site last went live. Vercel records every deploy on GitHub, so this needs no Vercel key. */
export async function lastDeploy(repo: string): Promise<number | null> {
  type Deploys = { deployments: { nodes: { createdAt: string; latestStatus: { state: string } | null }[] } };
  const { deployments } = await ask<Deploys>(repo, `query ($owner: String!, $name: String!) { ${inRepo} { deployments(first: 10, environments: ["Production", "production"], orderBy: { field: CREATED_AT, direction: DESC }) { nodes { createdAt latestStatus { state } } } } }`, {});
  const live = deployments.nodes.find((d) => d.latestStatus?.state === "SUCCESS");
  return live ? Date.parse(live.createdAt) : null;
}
