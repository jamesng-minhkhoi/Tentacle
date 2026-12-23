import { blanksIn } from "@/lib/blanks";
import { canThread, findIssues, type Issue } from "@/lib/thread";
import { countText, textLimit } from "@/lib/threads-limits";
import type { ComposerChannel, ComposerWhen, EditorPart } from "./composer-data";
import type { Times } from "@/server/posts";

export type ChannelIssue = Issue & { channel: ComposerChannel };
const minute = (at: number) => Math.floor(at / 60_000);

export const listNames = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

/** Everything about the post that decides whether it can go out. */
export function checkAll({ parts, selected, joined, when, times }: { parts: EditorPart[]; selected: ComposerChannel[]; joined: string[]; when: ComposerWhen; times: Times | null }) {
  const issues = selected.flatMap((channel): ChannelIssue[] => findIssues(channel.service, parts, joined.includes(channel.id)).map((issue) => ({ ...issue, channel })));
  const blanks = blanksIn(...parts.map((p) => p.text));
  const hasContent = parts.some((p) => p.text.trim() || p.media.length);
  const dueAt = when.mode === "schedule" ? when.dueAt : null;
  const taken = dueAt === null ? undefined : times?.taken.find((t) => minute(t.at) === minute(dueAt));
  const off = selected.filter((c) => c.disconnected);
  const broken = selected.filter((c) => c.disconnected || issues.some((i) => i.channel.id === c.id));
  return { issues, blanks, hasContent, taken, off, broken, ready: hasContent && selected.length > 0 && !broken.length && !blanks.length && !taken && !(when.mode === "schedule" && dueAt === null) };
}
export type Checks = ReturnType<typeof checkAll>;

export type Count = { used: number; limit: number; label: string; over: boolean; near: boolean };
/** The channel with the least room left, for one part. Null when no channel counts it. */
export function countFor(text: string, selected: ComposerChannel[], joined: string[]): Count | null {
  const counts = selected.filter((c) => !joined.includes(c.id) && canThread(c.service)).flatMap((c): Count[] => {
    const [used, limit] = [countText(c.service, text), textLimit(c.service)];
    return limit === null ? [] : [{ used, limit, label: `${used}/${limit}${selected.length > 1 ? ` on ${c.label}` : ""}`, over: used > limit, near: used >= limit * 0.9 }];
  });
  return counts.sort((a, b) => b.used / b.limit - a.used / a.limit)[0] ?? null;
}
