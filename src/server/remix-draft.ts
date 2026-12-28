import "server-only";
import { blanksIn, fillBlanks } from "@/lib/blanks";
import { activeLanguage } from "@/lib/languages";
import { titleFrom } from "@/lib/post-title";
import { currentHook, currentPost } from "@/lib/remix-post";
import { fromParts, partsOf } from "@/lib/thread";
import type { PostPart, RemixSession } from "@/lib/types";
import { newId } from "./db";
import { getFormat, listMemory, saveMemory, setMemoryRemoved } from "./db/create";
import { listDrafts, saveDraft } from "./db/posts";
import { getProduct, listProductChannels } from "./db/products";
import { tagPartsForProduct } from "./store-links";

/** What a draft says, to see if someone changed it by hand since Remix wrote it. */
const mark = (parts: PostPart[]) => JSON.stringify(parts.map((p) => [p.text, p.media.map((m) => m.file)]));

/** Keeps the post in Drafts from the first pick on. A draft that was sent or rewritten by hand is left alone and a new one is made. */
export async function keepDraft(session: RemixSession): Promise<RemixSession> {
  const rawParts = currentPost(session);
  if (!rawParts.length) return session;
  const [existing, format, channels, product] = await Promise.all([
    listDrafts(session.productId).then((all) => all.find((d) => d.id === session.draftId)),
    getFormat(session.formatId), listProductChannels(session.productId), getProduct(session.productId),
  ]);
  const language = session.brief.language ?? (product ? activeLanguage(product) : null);
  const hook = currentHook(session);
  const formatName = format?.name ?? null;
  const parts = product ? await tagPartsForProduct(rawParts, product, { channel: format?.channel ?? "threads", formatName, language }) : rawParts;
  const untouched = existing && mark(partsOf(existing)) === session.brief.kept;
  const now = Date.now();
  const words = { ...fromParts(parts), title: titleFrom(parts[0].text), updatedAt: now };
  const kept = { ...session.brief, language, hook, kept: mark(parts) };
  if (existing && untouched) {
    await saveDraft({ ...existing, ...words, formatName: formatName ?? existing.formatName, language, hook });
    return { ...session, brief: kept };
  }
  const id = newId();
  await saveDraft({
    id, productId: session.productId, ...words, channelIds: channels.filter((c) => c.service === "threads").map((c) => c.id), joined: [],
    formatName, language, hook, remixId: session.id, createdAt: now,
  });
  return { ...session, draftId: id, brief: kept };
}

async function savePickedHook(session: RemixSession, channel: "threads" | "reddit" | "x" | "youtube" | "linkedin", formatName: string, now: number) {
  const lines = session.rounds[1];
  const picked = lines?.variants.find((v) => v.id === lines.pickedId);
  if (!picked) return;
  const text = fillBlanks(picked.text, session.brief.answers);
  // A line with an open blank says nothing yet about how the owner writes.
  if (blanksIn(text).length) return;
  const languages = session.brief.language ? [session.brief.language] : null;
  await saveMemory({ id: `${session.id}:hook:${picked.id}:hook`, productId: session.productId, part: "hook", channel, languages, text, evidence: `Remix, ${formatName}`, createdAt: now });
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
  await savePickedHook(session, channel, format?.name ?? "saved format", now);
}
