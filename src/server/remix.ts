import "server-only";
import {
  buildPrompt, checkReply, learnedFromLook, mergeLearned, replySchema, roundNames, titleFrom, type CheckedReply, type PromptInput, type RawVariant,
} from "@/lib/remix-rules";
import type { Asset, Draft, Learned, MediaItem, Product, RemixRoundName, RemixSession, Variant } from "@/lib/types";
import { UserError } from "./action";
import { claude } from "./agent";
import { newId } from "./db";
import { getAsset, getFormat, getRemix, listAssets, listMemory, saveMemory, saveRemix, setMemoryRemoved } from "./db/create";
import { listDrafts, saveDraft } from "./db/posts";
import { getProduct, listProductChannels } from "./db/products";
import { ensureStarterFormats } from "./formats";
import { memoryPrompt } from "./memory";
import { renderQuoteCard } from "./render";

type Flight = { round: RemixRoundName; work: Promise<RemixSession> };
/** One answer at a time per remix, shared by reloads and double clicks. Survives hot reload. */
const holder = globalThis as { tentacleRemix?: Map<string, Flight> };
const flights = (holder.tentacleRemix ??= new Map());

export const writingRound = (sessionId: string) => flights.get(sessionId)?.round ?? null;

async function mustGet(sessionId: string): Promise<RemixSession> {
  const session = await getRemix(sessionId);
  if (!session) throw new UserError("This remix no longer exists. Start again from Formats.");
  return session;
}

/** For changes to a remix: refuses while Claude is still writing for it. */
async function mustGetIdle(sessionId: string): Promise<RemixSession> {
  if (flights.has(sessionId)) throw new UserError("Still writing. Give it a moment.");
  return mustGet(sessionId);
}

const store = async (session: RemixSession) => {
  const next = { ...session, updatedAt: Date.now() };
  await saveRemix(next);
  return next;
};

export async function startRemix(productId: string, formatId: string, assetId: string | null): Promise<RemixSession> {
  await ensureStarterFormats();
  const [product, format, asset] = await Promise.all([getProduct(productId), getFormat(formatId), assetId ? getAsset(assetId) : null]);
  if (!product) throw new UserError("This product no longer exists.");
  if (!format) throw new UserError("This format no longer exists. Pick another one.");
  if (assetId && asset?.productId !== productId) throw new UserError("This asset no longer exists. Pick another one.");
  const now = Date.now();
  return store({ id: newId(), productId, formatId, assetId, rounds: [], learned: [], draftId: null, createdAt: now, updatedAt: now });
}

const isPicture = (a: Asset) => Boolean(a.file && a.mime?.startsWith("image/")) && ["screenshot", "art", "photo"].includes(a.kind);
const asMedia = (a: Asset): MediaItem => ({ file: a.file ?? "", mime: a.mime ?? "", width: a.width ?? 0, height: a.height ?? 0, alt: a.name });

async function choosePictures(session: RemixSession, asset: Asset | null, steering: string | null): Promise<Asset[]> {
  if (asset?.file && !steering) return [asset];
  const others = (await listAssets(session.productId)).filter((a) => a.id !== asset?.id && isPicture(a));
  return [...(asset?.file ? [asset] : []), ...others].slice(0, 20);
}

/** Asks once, and once more when the answer breaks a rule. */
async function ask(input: PromptInput): Promise<CheckedReply> {
  const rules = { source: input.format.example, pictureIds: input.pictures.map((p) => p.id) };
  let problem: string | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    const reply = await claude.ask<unknown>({ prompt: buildPrompt({ ...input, problem }), schema: replySchema(input.round) });
    const checked = checkReply(input.round, reply, rules);
    if (checked.ok) return checked.value;
    problem = checked.problem;
  }
  throw new UserError("Claude's answer didn't fit twice in a row. Try again.");
}

async function finishVariant(raw: RawVariant, product: Product, pictures: Asset[]): Promise<Variant> {
  const variant: Variant = { id: newId(), name: raw.name, why: raw.why, text: raw.text };
  if (!raw.look) return variant;
  const picture = raw.look === "picture" ? pictures.find((p) => p.id === raw.pictureId) : undefined;
  if (picture) return { ...variant, look: raw.look, media: [asMedia(picture)] };
  if (raw.look === "card-light" || raw.look === "card-dark") return { ...variant, look: raw.look, media: [await renderQuoteCard(raw.cardText ?? raw.text, product.name, raw.look)] };
  return { ...variant, look: raw.look, media: [] };
}

const picksBefore = (session: RemixSession, index: number) => session.rounds.slice(0, index).map((r) => r.pickedId).join();

async function write(session: RemixSession, round: RemixRoundName, steering: string | null): Promise<RemixSession> {
  const index = roundNames.indexOf(round);
  const [product, format, asset, memory] = await Promise.all([
    getProduct(session.productId), getFormat(session.formatId), session.assetId ? getAsset(session.assetId) : null, memoryPrompt(session.productId),
  ]);
  if (!product || !format) throw new UserError("This remix no longer has its product or format.");
  const pictures = round === "look" ? await choosePictures(session, asset, steering) : [];
  const answer = await ask({ round, product, format, memory, asset, pictures, session, steering });
  const variants = await Promise.all(answer.variants.map((v) => finishVariant(v, product, pictures)));

  const latest = await mustGet(session.id);
  if (picksBefore(latest, index) !== picksBefore(session, index)) throw new UserError("You picked something else in the meantime. Try again.");
  // Nothing was picked or said yet in a first round, so there is nothing to learn from.
  const lessons = index > 0 || steering ? answer.learned : [];
  const evidence = steering ? "from your words" : `from round ${index}`;
  const known = (await listMemory(session.productId)).map((m) => m.text);
  return store({
    ...latest,
    rounds: [...latest.rounds.slice(0, index), { name: round, variants, pickedId: null, steering }],
    learned: mergeLearned(latest.learned, lessons.map((l) => ({ ...l, evidence })), known),
  });
}

/** Three new options for a round. Without steering it never replaces options that are already there. */
export async function writeRound(sessionId: string, round: RemixRoundName, steering: string | null): Promise<RemixSession> {
  const flight = flights.get(sessionId);
  if (flight?.round === round) return flight.work;
  if (flight) throw new UserError("Still writing. Give it a moment.");
  const work = (async () => {
    const session = await mustGet(sessionId);
    const index = roundNames.indexOf(round);
    if (session.rounds[index] && !steering) return session;
    if (session.rounds.length < index || session.rounds.slice(0, index).some((r) => !r.pickedId)) throw new UserError("Pick one in the round before this first.");
    return write(session, round, steering);
  })();
  flights.set(sessionId, { round, work });
  try { return await work; } finally { flights.delete(sessionId); }
}

/** Lessons drawn from this round or later no longer hold once a different option is picked. */
const lessonsBefore = (learned: Learned[], index: number) => learned.filter((l) => !(Number(/^from round (\d)$/.exec(l.evidence)?.[1] ?? 0) > index));

/** Picking the same option again changes nothing, so later rounds stay. A different one clears them. */
export async function pickVariant(sessionId: string, round: RemixRoundName, variantId: string): Promise<RemixSession> {
  const session = await mustGetIdle(sessionId);
  const index = roundNames.indexOf(round);
  const current = session.rounds[index];
  const variant = current?.variants.find((v) => v.id === variantId);
  if (!current || !variant) throw new UserError("That option is no longer here. Reload the page.");
  if (current.pickedId === variantId) return session;
  const lesson = round === "look" ? learnedFromLook(variant.look) : null;
  const known = lesson ? (await listMemory(session.productId)).map((m) => m.text) : [];
  const next = {
    ...session,
    rounds: [...session.rounds.slice(0, index), { ...current, pickedId: variantId }],
    learned: mergeLearned(lessonsBefore(session.learned, index), lesson ? [lesson] : [], known),
  };
  return store(round === "look" ? { ...next, draftId: await keepDraft(next, variant) } : next);
}

/** Saves the picked post as a draft. A draft that was sent or rewritten by hand is left alone and a new one is made. */
async function keepDraft(session: RemixSession, variant: Variant): Promise<string> {
  const looks = session.rounds[2]?.variants ?? [];
  const existing = (await listDrafts(session.productId)).find((d) => d.id === session.draftId);
  const untouched = existing && looks.some((v) => v.text === existing.caption && (v.media?.[0]?.file ?? null) === (existing.media[0]?.file ?? null));
  const now = Date.now();
  const words = { title: titleFrom(variant.text), caption: variant.text, media: variant.media ?? [], updatedAt: now };
  if (existing && untouched) {
    await saveDraft({ ...existing, ...words });
    return existing.id;
  }
  const [format, channels] = await Promise.all([getFormat(session.formatId), listProductChannels(session.productId)]);
  const draft: Draft = {
    id: newId(), productId: session.productId, ...words, channelIds: channels.filter((c) => c.service === "threads").map((c) => c.id),
    formatName: format?.name ?? null, remixId: session.id, createdAt: now,
  };
  await saveDraft(draft);
  return draft.id;
}

/** Learned items keep one id per remix and text, so finishing twice never saves them twice. */
async function saveLessons(session: RemixSession) {
  const now = Date.now();
  const prefix = `${session.id}:learned:`;
  const ids = new Map(session.learned.map((l) => [`${prefix}${l.part}:${l.text}`, l]));
  const saved = await listMemory(session.productId);
  for (const old of saved) if (old.id.startsWith(prefix) && !ids.has(old.id)) await setMemoryRemoved(old.id, true);
  for (const [id, l] of ids) await saveMemory({ id, productId: session.productId, part: l.part, text: l.text, evidence: l.evidence.replace(/^from round/, "From remix, round").replace(/^from/, "From"), createdAt: now });
  const hooks = session.rounds[1];
  const format = await getFormat(session.formatId);
  for (const v of hooks?.variants ?? []) {
    const part = v.id === hooks.pickedId ? "pick" : "pass";
    await saveMemory({ id: `${session.id}:hook:${v.id}:${part}`, productId: session.productId, part, text: v.text, evidence: `Remix, ${format?.name ?? "saved format"}`, createdAt: now });
  }
}

/** Ends a remix: the draft is ready for the composer and what was learned is kept. Sends nothing. */
export async function finishRemix(sessionId: string): Promise<string> {
  const session = await mustGetIdle(sessionId);
  const look = session.rounds[2];
  const variant = look?.variants.find((v) => v.id === look.pickedId);
  if (!variant) throw new UserError("Pick a look first.");
  const alive = session.draftId && (await listDrafts(session.productId)).some((d) => d.id === session.draftId);
  const draftId = alive && session.draftId ? session.draftId : await keepDraft(session, variant);
  if (draftId !== session.draftId) await store({ ...session, draftId });
  await saveLessons(session);
  return draftId;
}

/** Replaces `from` with `to`. Without `to` it removes, without `from` it adds back. Works on what is saved now, so it can't undo newer lessons. */
export async function changeLearned(sessionId: string, from: Learned | null, to: Learned | null): Promise<RemixSession> {
  const session = await mustGet(sessionId);
  const at = from ? session.learned.findIndex((l) => l.part === from.part && l.text === from.text) : -1;
  const learned = at === -1 ? mergeLearned(session.learned, to ? [to] : []) : session.learned.flatMap((l, i) => (i === at ? to ?? [] : l));
  return store({ ...session, learned });
}
