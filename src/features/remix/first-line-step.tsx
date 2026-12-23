"use client";
import { BlankQuestion, LineChoice } from "@/components/shared";
import { Button, Inline, Text } from "@/components/ui";
import { questionFor } from "@/lib/blanks";
import { asksOf, blanksOf } from "@/lib/remix-post";
import { firstLineOf } from "@/lib/remix-rules";
import type { RemixRound } from "@/lib/types";
import type { Remix } from "./use-remix";

/** Pick a first line, then answer what only the owner knows, one short question at a time. */
export function FirstLineStep({ remix, round, skipped, onSkip }: { remix: Remix; round: RemixRound; skipped: string[]; onSkip: (blanks: string[]) => void }) {
  const { session, busy } = remix;
  const { all, open } = blanksOf(session);
  const waiting = open.filter((b) => !skipped.includes(b));
  const [blank] = waiting;
  // The first choice is the post's own line, so what follows it follows every other choice too.
  const [own] = round.variants;
  const { rest } = firstLineOf(own.text, Boolean(own.more?.length));
  const next = () => remix.open("look");

  const fill = async (answer: string) => {
    const now = await remix.answer(blank, answer);
    if (now && !blanksOf(now).open.some((b) => !skipped.includes(b))) remix.open("look", now);
  };
  const skip = () => {
    onSkip([...skipped, blank]);
    if (waiting.length === 1) next();
  };

  return (
    <>
      <LineChoice label="First line" lines={round.variants.map((v) => ({ id: v.id, text: v.text.slice(0, v.text.length - rest.length) }))} value={round.pickedId} disabled={Boolean(busy)} onChange={(id) => void remix.choose("hook", id)} />
      {blank ? <BlankQuestion key={blank} question={questionFor(blank, asksOf(session))} count={`Blank ${all.indexOf(blank) + 1} of ${all.length}`} busy={busy === "saving"} onQuiet={skip} onFill={(answer) => void fill(answer)} />
        : <Inline><Button variant="primary" disabled={Boolean(busy)} onClick={next}>Use this first line</Button></Inline>}
      {open.length > 0 && <Text variant="small" tone="secondary">Leave any time, it stays in Drafts. Fill in every blank to queue it.</Text>}
    </>
  );
}
