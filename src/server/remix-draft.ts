import "server-only";
import { blanksIn, fillBlanks } from "@/lib/blanks";
import { titleFrom } from "@/lib/post-title";
import { currentPost } from "@/lib/remix-post";
import { fromParts, partsOf } from "@/lib/thread";
import type { PostPart, RemixSession } from "@/lib/types";
import { newId } from "./db";
import { getFormat, listMemory, saveMemory, setMemoryRemoved } from "./db/create";
import { listDrafts, saveDraft } from "./db/posts";
import { listProductChannels } from "./db/products";

/** What a draft says, to see if someone changed it by hand since Remix wrote it. */
const mark = (parts: PostPart[]) => JSON.stringify(parts.map((p) => [p.text, p.media.map((m) => m.file)]));

/** Keeps the post in Drafts from the first pick on. A draft that was sent or rewritten by hand is left alone and a new one is made. */
export async function keepDraft(session: RemixSession): Promise<RemixSession> {
  const parts = currentPost(session);
  if (!parts.length) return session;
  const existing = (await listDrafts(session.productId)).find((d) => d.id === session.draftId);
  const untouched = existing && mark(partsOf(existing)) === session.brief.kept;
  const now = Date.now();
  const words = { ...fromParts(parts), title: titleFrom(parts[0].text), updatedAt: now };
  const kept = { ...session.brief, kept: mark(parts) };
  if (existing && untouched) {
    await saveDraft({ ...existing, ...words });
    return { ...session, brief: kept };
  }
  const [format, channels] = await Promise.all([getFormat(session.formatId), listProductChannels(session.productId)]);
  const id = newId();
  await saveDraft({
    id, productId: session.productId, ...words, channelIds: channels.filter((c) => c.service === "threads").map((c) => c.id), joined: [],
    formatName: format?.name ?? null, remixId: session.id, createdAt: now,
  });
  return { ...session, draftId: id, brief: kept };
}

/** Learned items keep one id per remix and text, so finishing twice never saves them twice. */
export async function saveLessons(session: RemixSession) {
  const now = Date.now();
  const prefix = `${session.id}:learned:`;
  const ids = new Map(session.learned.map((l) => [`${prefix}${l.part}:${l.text}`, l]));
  const [saved, format] = await Promise.all([listMemory(session.productId), getFormat(session.formatId)]);
  const channel = format?.channel ?? "threads";
  for (const old of saved) if (old.id.startsWith(prefix) && !ids.has(old.id)) await setMemoryRemoved(old.id, true);
  for (const [id, l] of ids) {
    await saveMemory({
      id, productId: session.productId, part: l.part, channel: l.part === "rule" ? channel : null,
      text: l.text, evidence: l.evidence.replace(/^from round/, "From remix, round").replace(/^from/, "From"), createdAt: now,
    });
  }
  const lines = session.rounds[1];
  for (const v of lines?.variants ?? []) {
    if (v.id !== lines.pickedId) continue;
    const text = fillBlanks(v.text, session.brief.answers);
    // A line with an open blank says nothing yet about how the owner writes.
    if (!blanksIn(text).length) {
      await saveMemory({ id: `${session.id}:hook:${v.id}:hook`, productId: session.productId, part: "hook", channel, text, evidence: `Remix, ${format?.name ?? "saved format"}`, createdAt: now });
    }
  }
}
