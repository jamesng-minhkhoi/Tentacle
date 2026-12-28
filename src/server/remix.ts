import "server-only";
import { cleanAnswer } from "@/lib/blanks";
import { activeLanguage, inLanguage, languageCode } from "@/lib/languages";
import { blanksOf } from "@/lib/remix-post";
import { asksStory, learnedFromLook, mergeLearned, pickedOf, roundNames } from "@/lib/remix-rules";
import type { Learned, RemixRoundName, RemixSession, Story } from "@/lib/types";
import { UserError } from "./action";
import { newId } from "./db";
import { getAsset, getFormat, getRemix, listMemory, saveRemix } from "./db/create";
import { getProduct } from "./db/products";
import { ensureStarterFormats } from "./formats";
import { memoryPrompt } from "./memory";
import { keepDraft, saveLessons } from "./remix-draft";
import { emptyBrief, writeOptions } from "./remix-write";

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

export async function startRemix(productId: string, formatId: string, assetId: string | null, rawLanguage?: string | null): Promise<RemixSession> {
  await ensureStarterFormats();
  const [product, format, asset] = await Promise.all([getProduct(productId), getFormat(formatId), assetId ? getAsset(assetId) : null]);
  if (!product) throw new UserError("This product no longer exists.");
  if (!format || format.type === "apps") throw new UserError("This format no longer exists. Pick another one.");
  if (format.channel !== "threads") throw new UserError("Tentacle writes for Threads today. Pick a Threads format.");
  if (assetId && asset?.productId !== productId) throw new UserError("This asset no longer exists. Pick another one.");
  const language = rawLanguage ? languageCode(rawLanguage) : activeLanguage(product);
  if (rawLanguage && !language) throw new UserError(`“${rawLanguage}” isn't a language code. Try en, vi, ja or pt-BR.`);
  const now = Date.now();
  return store({ id: newId(), productId, formatId, assetId, rounds: [], learned: [], draftId: null, brief: { ...emptyBrief, language }, createdAt: now, updatedAt: now });
}

export async function setRemixLanguage(sessionId: string, rawLanguage: string): Promise<RemixSession> {
  const session = await mustGetIdle(sessionId);
  const language = languageCode(rawLanguage);
  if (!language) throw new UserError(`“${rawLanguage}” isn't a language code. Try en, vi, ja or pt-BR.`);
  if (session.brief.language === language) return session;
  return store(await keepDraft({ ...session, brief: { ...session.brief, language } }));
}

const picksBefore = (session: RemixSession, index: number) => session.rounds.slice(0, index).map((r) => r.pickedId).join();

async function write(session: RemixSession, round: RemixRoundName, steering: string | null): Promise<RemixSession> {
  const index = roundNames.indexOf(round);
  const [product, format, asset] = await Promise.all([
    getProduct(session.productId), getFormat(session.formatId), session.assetId ? getAsset(session.assetId) : null,
  ]);
  if (!product || !format) throw new UserError("This remix no longer has its product or format.");
  if (format.channel !== "threads") throw new UserError("Tentacle writes for Threads today. Pick a Threads format.");
  const language = session.brief.language ?? activeLanguage(product);
  const [memory, saved] = await Promise.all([memoryPrompt(session.productId, format.channel, format.id, language), listMemory(session.productId)]);
  const hooks = saved.filter((m) => m.part === "hook" && (!m.channel || m.channel === format.channel) && inLanguage(m.languages, language)).map((m) => m.text);
  if (asksStory(format.type) && !session.brief.story) throw new UserError("Say what happened first.");
  const { variants, pickedId, learned, brief } = await writeOptions({ round, product, format, memory, saved, asset, session, steering, language, hooks });

  const latest = await mustGet(session.id);
  if (picksBefore(latest, index) !== picksBefore(session, index)) throw new UserError("You picked something else in the meantime. Try again.");
  // Nothing was picked or said yet in a first round, so there is nothing to learn from.
  const lessons = index > 0 || steering ? learned : [];
  const evidence = steering ? "from your words" : `from round ${index}`;
  return store({
    ...latest,
    rounds: [...latest.rounds.slice(0, index), { name: round, variants, pickedId, steering }], brief: { ...latest.brief, language, ...brief },
    learned: mergeLearned(latest.learned, lessons.map((l) => ({ ...l, evidence })), saved.map((m) => m.text)),
  });
}

/** New options for a round. Without steering it never replaces options that are already there. */
export async function writeRound(sessionId: string, round: RemixRoundName, steering: string | null): Promise<RemixSession> {
  const flight = flights.get(sessionId);
  if (flight?.round === round) return flight.work;
  if (flight) throw new UserError("Still writing. Give it a moment.");
  const work = (async () => {
    const session = await mustGet(sessionId);
    const index = roundNames.indexOf(round);
    if (session.rounds[index] && !steering) return session;
    if (session.rounds.length < index || session.rounds.slice(0, index).some((r) => !r.pickedId)) throw new UserError("Pick one in the step before this first.");
    return write(session, round, steering);
  })();
  flights.set(sessionId, { round, work });
  try { return await work; } finally { flights.delete(sessionId); }
}

/** Lessons drawn from this round or later no longer hold once a different option is picked. */
const lessonsBefore = (learned: Learned[], index: number) => learned.filter((l) => !(Number(/^from round (\d)$/.exec(l.evidence)?.[1] ?? 0) > index));

/** Picking the same option again changes nothing, so later rounds stay. A different one clears them. Every pick is kept in Drafts. */
export async function pickVariant(sessionId: string, round: RemixRoundName, variantId: string): Promise<RemixSession> {
  const session = await mustGetIdle(sessionId);
  const index = roundNames.indexOf(round);
  const current = session.rounds[index];
  const variant = current?.variants.find((v) => v.id === variantId);
  if (!current || !variant) throw new UserError("That option is no longer here. Reload the page.");
  if (current.pickedId === variantId) return session;
  const lesson = round === "look" ? learnedFromLook(variant.look) : null;
  const known = lesson ? (await listMemory(session.productId)).map((m) => m.text) : [];
  return store(await keepDraft({
    ...session,
    rounds: [...session.rounds.slice(0, index), { ...current, pickedId: variantId }],
    learned: mergeLearned(lessonsBefore(session.learned, index), lesson ? [lesson] : [], known),
  }));
}

/** What really happened, for a story. A different story starts the options over. */
export async function tellStory(sessionId: string, story: Story): Promise<RemixSession> {
  const session = await mustGetIdle(sessionId);
  const { brief } = session;
  if (session.rounds.length && JSON.stringify(brief.story) === JSON.stringify(story)) return session;
  return store({ ...session, rounds: [], learned: [], brief: { ...brief, story, answers: {}, facts: [] } });
}

/** Fills one blank with the owner's words, everywhere it is used. */
export async function answerBlank(sessionId: string, blank: string, answer: string): Promise<RemixSession> {
  const session = await mustGet(sessionId);
  const words = cleanAnswer(answer);
  if (!words) throw new UserError("Write a few words, or skip it for now.");
  if (!blanksOf(session).all.includes(blank)) throw new UserError("That blank is no longer in the post.");
  return store(await keepDraft({ ...session, brief: { ...session.brief, answers: { ...session.brief.answers, [blank]: words } } }));
}

/** Ends a remix: the draft is ready for the composer and what was learned is kept. Sends nothing. A picture is optional. */
export async function finishRemix(sessionId: string, wordsOnly: boolean): Promise<string> {
  const session = await mustGet(sessionId);
  if (!pickedOf(session, "direction")) throw new UserError("Pick a direction first.");
  const plain = { ...session, rounds: session.rounds.map((r) => (r.name === "look" ? { ...r, pickedId: null } : r)), learned: session.learned.filter((l) => l.evidence !== "from round 3") };
  const done = await store(await keepDraft(wordsOnly ? plain : session));
  await saveLessons(done);
  if (!done.draftId) throw new UserError("Pick a direction first.");
  return done.draftId;
}

/** Replaces `from` with `to`. Without `to` it removes, without `from` it adds back. Works on what is saved now, so it can't undo newer lessons. */
export async function changeLearned(sessionId: string, from: Learned | null, to: Learned | null): Promise<RemixSession> {
  const session = await mustGet(sessionId);
  const at = from ? session.learned.findIndex((l) => l.part === from.part && l.text === from.text) : -1;
  const learned = at === -1 ? mergeLearned(session.learned, to ? [to] : []) : session.learned.flatMap((l, i) => (i === at ? to ?? [] : l));
  return store({ ...session, learned });
}
