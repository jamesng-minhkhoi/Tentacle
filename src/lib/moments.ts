export type Moment = { source: string; name: string; text: string; at: number };

const commitSubject = /^(feat|fix)(?:\([^)]*\))?!?:\s*(.+)$/i;
const featVerb = /^(?:add|adds|added|ship|ships|introduce|launch|build|implement|create)\s+/i;
const fixVerb = /^(?:fix|fixes|fixed|correct|repair|resolve)\s+/i;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** True for bug-fix commits, which Knowledge counts and leaves out of "What's new". */
export const isFixMoment = (name: string) => /^(?:You fixed |Fixed: )/i.test(name.trim());

/** Only new things and fixes are worth posting about. Chores, docs and refactors return null. */
export function describeCommit(subject: string): string | null {
  const [, type, rest] = commitSubject.exec(subject.trim()) ?? [];
  if (!type) return null;
  if (type.toLowerCase() === "feat") return featVerb.test(rest) ? `You shipped ${rest.replace(featVerb, "")}` : `New: ${rest}`;
  return fixVerb.test(rest) ? `You fixed ${rest.replace(fixVerb, "")}` : `Fixed: ${rest}`;
}

const rows = (out: string) => out.split("\n").filter(Boolean).map((line) => line.split("\x1f"));

/** Reads `git log --format=%H%x1f%ct%x1f%s`. */
export function commitMoments(out: string): Moment[] {
  return rows(out).flatMap(([sha, seconds, subject = ""]) => {
    const name = describeCommit(subject);
    return name ? [{ source: `commit ${sha}`, name, text: capital(name), at: Number(seconds) * 1000 }] : [];
  });
}

/** Reads `git for-each-ref --format=%(refname:short)%1f%(creatordate:unix)`. */
export function tagMoments(out: string, since: number): Moment[] {
  return rows(out).flatMap(([tag, seconds]) => {
    const at = Number(seconds) * 1000;
    return at >= since ? [{ source: `tag ${tag}`, name: `You released ${tag}`, text: `You released ${tag}`, at }] : [];
  });
}

/** A release as a person would say it: "New: new header (#12)" reads "New header". */
export const releaseName = (name: string) => capital(name.replace(/^New: /, "").replace(/(?:\s*\(#\d+\))+$/, ""));
