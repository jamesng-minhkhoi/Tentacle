import { blanksIn, fillBlanks } from "./blanks";
import { pickedOf } from "./remix-rules";
import type { MediaItem, PostPart, RemixSession } from "./types";

/** The words as picked so far, blanks still open. */
export function pickedWords(session: RemixSession): string[] {
  const picked = pickedOf(session, "hook") ?? pickedOf(session, "direction");
  return picked ? [picked.text, ...(picked.more ?? [])] : [];
}

/** The saved hook matching the picked first line, if any. */
export function currentHook(session: RemixSession): string | null {
  const line = pickedOf(session, "hook");
  if (line && line.hook !== undefined) return line.hook;
  return pickedOf(session, "direction")?.hook ?? session.brief.hook ?? null;
}

/** The question for each blank comes from the direction that has it. */
export const asksOf = (session: RemixSession): Record<string, string> => pickedOf(session, "direction")?.asks ?? {};

/** Every blank in the picked post, in order, and the ones still open. */
export function blanksOf(session: RemixSession) {
  const all = blanksIn(...pickedWords(session));
  return { all, open: all.filter((b) => !Object.hasOwn(session.brief.answers, b)) };
}

/** The post as it stands: picked words, answers filled in, picture on the first part, and where words came from. */
export function currentPost(session: RemixSession): PostPart[] {
  const { answers, story } = session.brief;
  const media: MediaItem[] = pickedOf(session, "look")?.media ?? [];
  return pickedWords(session).map((words, i) => {
    const answered = blanksIn(words).some((b) => Object.hasOwn(answers, b));
    const source = answered ? "from your answers" : story && i === 0 ? "from your words" : undefined;
    return { text: fillBlanks(words, answers), media: i === 0 ? media : [], ...(source && { source }) };
  });
}
