import "server-only";
import { assetCards, pickAssetVersion } from "@/lib/asset-versions";
import { partsFor, postGroups } from "@/lib/composer";
import { blanksIn, fillBlanks } from "@/lib/blanks";
import { activeLanguage } from "@/lib/languages";
import { pickedWords } from "@/lib/remix-post";
import { buildPrompt, type PromptInput } from "@/lib/remix-prompt";
import { checkDirections, checkLines, checkLook, replySchemas, type Lesson, type Truth } from "@/lib/remix-reply";
import { directionKinds, directions, directionWhy, firstLineOf, pickedOf, type Checked, type LookKind } from "@/lib/remix-rules";
import type { Asset, MediaItem, MemoryItem, Product, RemixBrief, RemixRound, RemixSession, Variant } from "@/lib/types";
import { UserError } from "./action";
import { claude } from "./agent";
import { newId } from "./db";
import { listAssets } from "./db/create";
import { renderQuoteCard } from "./render";

export type RoundInput = Omit<PromptInput, "pictures" | "problem"> & { product: Product; saved: MemoryItem[] };
export type Written = Pick<RemixRound, "variants" | "pickedId"> & { learned: Lesson[]; brief?: Partial<RemixBrief> };

/** Asks once, and once more when the answer breaks a rule. */
async function ask<T>(input: PromptInput, schema: object, check: (reply: unknown) => Checked<T>): Promise<T> {
  let problem: string | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    const checked = check(await claude.ask<unknown>({ prompt: buildPrompt({ ...input, problem }), schema }));
    if (checked.ok) return checked.value;
    problem = checked.problem;
  }
  throw new UserError("Claude's answer didn't fit twice in a row. Try again.");
}

const facts = (saved: MemoryItem[]) => saved.filter((m) => m.part === "context").map((m) => m.text);

/** Everything that may be said as true: saved facts and the owner's own words. */
function truthFor({ format, product, saved, session, asset, steering, hooks, language }: RoundInput): Truth {
  const { story, answers } = session.brief;
  const said = [...facts(saved), product.name, story?.number, story?.text, asset?.name, asset?.text, steering, ...session.rounds.map((r) => r.steering), ...Object.values(answers)];
  return { source: partsFor(format, language).map(p => p.example).join("\n"), productName: product.name, known: said.filter(Boolean).join("\n"), hooks };
}

async function writeDirections(input: RoundInput): Promise<Written> {
  const { format, product, session, asset, steering, saved } = input;
  const needed = postGroups(partsFor(format)).length;
  const steered = Boolean(steering ?? asset);
  const rules = { ...truthFor(input), needed, memory: facts(saved), told: steered || Boolean(session.brief.story), steered };
  const { posts, facts: used, learned } = await ask({ ...input, pictures: [] }, replySchemas.direction(needed), (reply) => checkDirections(reply, rules));
  const variants = directionKinds.map((kind): Variant => {
    const { parts: [text, ...more], asks, hook } = posts[kind];
    return { id: newId(), name: directions[kind].name, why: directionWhy(kind, [text, ...more], product.name), text, more, asks, hook };
  });
  return { variants, pickedId: null, learned, brief: { facts: used, answers: {} } };
}

/** The post's own first line stays the first choice, so keeping it takes no work. */
async function writeLines(input: RoundInput): Promise<Written> {
  const picked = pickedOf(input.session, "direction");
  if (!picked) throw new UserError("Pick a direction first.");
  const more = picked.more ?? [];
  const { line: own, rest } = firstLineOf(picked.text, more.length > 0);
  const truth = truthFor(input);
  const { lines, hooks, learned } = await ask({ ...input, pictures: [] }, replySchemas.hook(),
    (reply) => checkLines(reply, { ...truth, known: `${truth.known}\n${[picked.text, ...more].join("\n")}`, current: own, blanks: blanksIn(picked.text, ...more) }));
  const lineChoices = [own, ...lines];
  const hookChoices = [picked.hook ?? null, ...hooks];
  const variants = lineChoices.map((line, i): Variant => ({ id: newId(), name: `First line ${i + 1}`, why: "", text: `${line}${rest}`, more, hook: hookChoices[i] }));
  return { variants, pickedId: variants[0].id, learned };
}

const isPicture = (a: Asset) => Boolean(a.file && a.mime?.startsWith("image/")) && ["screenshot", "art", "photo"].includes(a.kind);
const asMedia = (a: Asset): MediaItem => ({ file: a.file ?? "", mime: a.mime ?? "", width: a.width ?? 0, height: a.height ?? 0, alt: a.name });

async function choosePictures({ session, asset, steering, product, language }: RoundInput): Promise<Asset[]> {
  const lang = language ?? session.brief.language ?? activeLanguage(product);
  const allAssets = await listAssets(session.productId);
  const pickedFor = (id: string) => pickAssetVersion(allAssets, id, lang)?.asset;
  const chosen = asset?.file ? (pickedFor(asset.id) ?? asset) : null;
  if (chosen && !steering) return [chosen];
  const others = assetCards(allAssets)
    .map(({ root }) => pickedFor(root.id) ?? root)
    .filter((a) => a.id !== chosen?.id && isPicture(a));
  return [...(chosen ? [chosen] : []), ...others].slice(0, 20);
}

/** Pictures only: the words are final by now, so Claude never gets to change them. */
async function writeLooks(input: RoundInput): Promise<Written> {
  const [text, ...more] = pickedWords(input.session);
  const post = [text, ...more].map((w) => fillBlanks(w, input.session.brief.answers)).join("\n");
  const pictures = await choosePictures(input);
  const { line, pictureId } = await ask({ ...input, pictures }, replySchemas.look(), (reply) => checkLook(reply, { post, pictureIds: pictures.map((p) => p.id) }));
  const picture = pictures.find((p) => p.id === pictureId) ?? pictures[0];
  const option = (look: LookKind, name: string, why: string, media: MediaItem): Variant => ({ id: newId(), name, why, text, more, look, media: [media] });
  return {
    variants: [
      ...(picture ? [option("picture", "Your picture", picture.name, asMedia(picture))] : []),
      option("card-light", "Light card", "Its strongest line, on a light background", await renderQuoteCard(line, input.product.name, "card-light")),
      option("card-dark", "Dark card", "The same line, on a dark background", await renderQuoteCard(line, input.product.name, "card-dark")),
    ],
    pickedId: null, learned: [],
  };
}

const writers = { direction: writeDirections, hook: writeLines, look: writeLooks };
export const writeOptions = (input: RoundInput): Promise<Written> => writers[input.round](input);

export const emptyBrief: RemixSession["brief"] = { story: null, answers: {}, facts: [], kept: null };
