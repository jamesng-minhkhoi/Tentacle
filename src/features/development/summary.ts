import { countTrend, dayKey, dayKeys, dayLabel, series, type Trend } from "@/lib/days";
import { bumpedVersion, plainTitle, workKind, type BuildRun, type RepoData, type WorkKind } from "@/lib/repo";

const weeks = 12;
const sparks = 8;
type Stat = { value: string | null; note: string; tone: Trend["tone"]; points?: number[] };

const countIn = (times: number[], keys: string[]) => {
  const wanted = new Set(keys);
  return times.filter((at) => wanted.has(dayKey(at))).length;
};
const startOf = (key: string) => new Date(`${key}T00:00`).getTime();

/** GitHub releases, or version bumps when the repo doesn't use releases. */
export function versionsOf(data: RepoData): { from: "releases" | "bumps"; list: { name: string; at: number }[] } {
  if (data.releases.length) return { from: "releases", list: data.releases };
  return { from: "bumps", list: data.merged.flatMap((p) => { const name = bumpedVersion(p.title); return name ? [{ name, at: p.at }] : []; }) };
}

export function versionStat(data: RepoData, now: number): Stat & { label: string } {
  const { from, list } = versionsOf(data);
  const times = list.map((v) => v.at);
  const count = countIn(times, dayKeys(now, 30));
  const trend = countTrend(count, countIn(times, dayKeys(now, 30, 30)), "the 30 days before");
  return {
    label: from === "releases" ? "Releases, 30 days" : "New versions, 30 days",
    ...(list.length ? { value: String(count), note: trend.text, tone: trend.tone } : { value: null, note: "No releases on GitHub", tone: "flat" as const }),
    points: series(now, sparks, 7, (keys) => countIn(times, keys)),
  };
}

export function mergedStat(data: RepoData, now: number): Stat {
  const times = data.merged.map((p) => p.at);
  const count = countIn(times, dayKeys(now, 7));
  const trend = countTrend(count, countIn(times, dayKeys(now, 7, 7)), "last week");
  return { value: String(count), note: trend.text, tone: trend.tone, points: series(now, sparks, 7, (keys) => countIn(times, keys)) };
}

/** Works back from today's count, so it stays right even for issues older than what was read. */
const openAt = (data: RepoData, at: number) =>
  data.openIssues - data.issues.filter((i) => i.opened > at && i.closed === null).length + data.issues.filter((i) => i.opened <= at && i.closed !== null && i.closed > at).length;

export function issueStat(data: RepoData, now: number): Stat {
  const day = 86_400_000;
  const trend = countTrend(data.openIssues, openAt(data, now - 7 * day), "last week");
  const tone = trend.tone === "up" ? "down" : trend.tone === "down" ? "up" : "flat"; // Fewer open issues is the good direction.
  const ends = Array.from({ length: sparks }, (_, i) => now - (sparks - 1 - i) * 7 * day).filter((at) => at >= data.issuesSince);
  return { value: String(data.openIssues), note: trend.text, tone, points: ends.map((at) => openAt(data, at)) };
}

function passRate(builds: BuildRun[], keys: string[]): number | null {
  const wanted = new Set(keys);
  const ran = builds.filter((b) => b.result !== "not-started" && wanted.has(dayKey(b.at)));
  return ran.length ? Math.round((ran.filter((b) => b.result === "passed").length / ran.length) * 100) : null;
}

function rateTrend(rate: number, before: number | null): Pick<Stat, "note" | "tone"> {
  if (before === null) return { note: "Nothing to compare last week", tone: "flat" };
  const change = rate - before;
  if (change === 0) return { note: "Same as last week", tone: "flat" };
  return { note: `${change > 0 ? "+" : "−"}${Math.abs(change)} pts vs last week`, tone: change > 0 ? "up" : "down" };
}

/** Checks that GitHub never started are left out of the rate and named instead. */
export function buildStat(data: RepoData, now: number): Stat {
  const rate = passRate(data.builds, dayKeys(now, 7));
  const points = series(now, sparks, 1, (keys) => passRate(data.builds, keys) ?? NaN).filter((n) => !Number.isNaN(n));
  const base = { value: rate === null ? null : `${rate}%`, points };
  if (data.blocked !== null) return { ...base, note: /payment|billing|spending/i.test(data.blocked) ? "Checks stopped: GitHub billing" : "GitHub isn't starting checks", tone: "down" };
  if (rate === null) return { ...base, note: "No checks ran this week", tone: "flat" };
  return { ...base, ...rateTrend(rate, passRate(data.builds, dayKeys(now, 7, 7))) };
}

/** Rolling weeks ending today, named by their first day. Weeks GitHub wasn't read for are left out. */
export function mergedPerWeek(data: RepoData, now: number) {
  const times = data.merged.map((p) => p.at);
  return Array.from({ length: weeks }, (_, i) => dayKeys(now, 7, (weeks - 1 - i) * 7))
    .filter((keys) => startOf(keys[0]) >= data.mergedSince)
    .map((keys) => ({ label: dayLabel(keys[0]), value: countIn(times, keys) }));
}

/** The newest features, with the first version that came out after each one. */
export function shipped(data: RepoData, count: number) {
  const versions = versionsOf(data).list.toSorted((a, b) => a.at - b.at);
  return data.merged.filter((p) => workKind(p.title) === "feature").slice(0, count).map((p) => ({
    title: plainTitle(p.title), url: p.url, at: p.at, version: versions.find((v) => v.at >= p.at)?.name ?? null,
  }));
}

const kinds: [WorkKind, string][] = [["feature", "New features"], ["fix", "Fixes"], ["chore", "Refactors and chores"], ["other", "Not labelled"]];

export function workSplit(data: RepoData, now: number, days: number) {
  const wanted = new Set(dayKeys(now, days));
  const prs = data.merged.filter((p) => wanted.has(dayKey(p.at)));
  return kinds.map(([kind, label]) => ({ kind, label, count: prs.filter((p) => workKind(p.title) === kind).length }))
    .filter((row) => row.kind !== "other" || row.count > 0)
    .map(({ label, count }) => ({ label, value: count, text: prs.length ? `${Math.round((count / prs.length) * 100)}%` : "0%" }));
}
