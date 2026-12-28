"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "@/components/ui";
import { blanksOf } from "@/lib/remix-post";
import { roundNames } from "@/lib/remix-rules";
import type { Learned, RemixRoundName, RemixSession, Result, Story } from "@/lib/types";
import { changeLanguage, fillBlank, pick, saveLearned, tell, write } from "./actions";

export type Step = "story" | RemixRoundName;
export type Failure = { round: RemixRoundName; steering: string | null; message: string };
const lost = { ok: false as const, error: "Tentacle didn't answer. Check that it's still running, then try again." };
export const safely = <T,>(call: Promise<Result<T>>): Promise<Result<T>> => call.catch(() => lost);

export const roundOf = (session: RemixSession, name: RemixRoundName) => session.rounds.find((r) => r.name === name) ?? null;

/** Where to pick up again: the first step with something left to do. */
function openStep(session: RemixSession, storyFirst: boolean): Step {
  if (storyFirst && !session.brief.story) return "story";
  if (!roundOf(session, "direction")?.pickedId) return "direction";
  return roundOf(session, "look") && !blanksOf(session).open.length ? "look" : "hook";
}

export function useRemix(initial: RemixSession, writing: RemixRoundName | null, storyFirst: boolean) {
  const [session, setSession] = useState(initial);
  const [view, setView] = useState<Step>(() => writing ?? openStep(initial, storyFirst));
  /** Only one answer is on its way at a time, and it belongs to the step that asked for it. */
  const [busy, setBusy] = useState<"writing" | "saving" | null>(() => (writing || (view !== "story" && !roundOf(initial, view)) ? "writing" : null));
  const [failure, setFailure] = useState<Failure | null>(null);
  const started = useRef(false);

  const writeRound = useCallback(async (round: RemixRoundName, steering: string | null) => {
    started.current = true;
    setBusy("writing");
    setFailure(null);
    setView(round);
    const result = await safely(write(initial.id, round, steering));
    if (result.ok) setSession(result.data);
    else setFailure({ round, steering, message: result.error });
    setBusy(null);
  }, [initial.id]);

  /** What the page still needs when it opens. A reload in the middle of writing waits for the same answer. */
  const needed = useRef(busy === "writing" && view !== "story" ? view : null);
  useEffect(() => {
    if (started.current || !needed.current) return;
    const round = needed.current;
    const timer = setTimeout(() => void writeRound(round, null), 0);
    return () => clearTimeout(timer);
  }, [writeRound]);

  /** Saves something small and shows what came back. */
  const save = async (call: Promise<Result<RemixSession>>, problem: string) => {
    setBusy("saving");
    setFailure(null);
    const result = await safely(call);
    setBusy(null);
    if (result.ok) setSession(result.data);
    else toast.error(problem, result.error);
    return result.ok ? result.data : null;
  };

  const open = (round: RemixRoundName, now = session) => (roundOf(now, round) ? setView(round) : void writeRound(round, null));

  /** A direction leads on to its first lines. Other picks stay where they are. */
  const choose = async (round: RemixRoundName, variantId: string) => {
    if (busy) return;
    const before = session;
    const picked = roundOf(session, round)?.pickedId === variantId;
    // Shown at once: the choice is already clear.
    if (!picked) setSession({ ...session, rounds: session.rounds.map((r) => (r.name === round ? { ...r, pickedId: variantId } : r)) });
    const now = picked ? session : await save(pick(session.id, round, variantId), "Couldn't save your pick");
    if (!now) return setSession(before);
    if (round === "direction") open("hook", now);
  };

  const tellStory = async (story: Story) => {
    const now = await save(tell(session.id, story), "Couldn't save your story");
    if (now) open("direction", now);
  };

  const answer = (blank: string, words: string) => save(fillBlank(session.id, blank, words), "Couldn't save your answer");

  const setLanguage = async (code: string) => {
    if (busy || session.brief.language === code) return;
    const before = session;
    setSession({ ...session, brief: { ...session.brief, language: code } });
    const now = await save(changeLanguage(session.id, code), "Couldn’t change language");
    if (!now) {
      setSession(before);
      return;
    }
    toast.undo({
      title: "Changed remix language",
      onUndo: () => {
        const prev = before.brief.language;
        if (prev) void save(changeLanguage(session.id, prev), "Couldn’t undo that");
      },
    });
  };

  /** Only the learned list is taken from the answer: a round may have been written in the meantime. */
  const changeLearned = async (from: Learned | null, to: Learned | null) => {
    const result = await safely(saveLearned(initial.id, from, to));
    if (result.ok) setSession((now) => ({ ...now, learned: result.data.learned }));
    else toast.error("Couldn't save that change", result.error);
    return result.ok;
  };

  return { session, view, setView, busy, failure, writeRound, open, choose, tellStory, answer, setLanguage, changeLearned };
}

export type Remix = ReturnType<typeof useRemix>;
/** A step can be opened again once there is something in it. */
export const hasStep = (session: RemixSession, step: Step) => step === "story" || Boolean(roundOf(session, step));
export const stepsFor = (storyFirst: boolean): Step[] => (storyFirst ? ["story", ...roundNames] : roundNames);
