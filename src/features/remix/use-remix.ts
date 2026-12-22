"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "@/components/ui";
import { roundNames } from "@/lib/remix-rules";
import type { Learned, RemixRoundName, RemixSession, Result } from "@/lib/types";
import { pick, saveLearned, write } from "./actions";

export type Failure = { round: number; steering: string | null; message: string };
const lost = { ok: false as const, error: "Tentacle didn't answer. Check that it's still running, then try again." };
export const safely = <T,>(call: Promise<Result<T>>): Promise<Result<T>> => call.catch(() => lost);

/** The round to show: the first one without a pick, or the last one. */
function openRound(session: RemixSession) {
  const next = session.rounds.findIndex((r) => !r.pickedId);
  return next === -1 ? Math.min(session.rounds.length, roundNames.length - 1) : next;
}

export function useRemix(initial: RemixSession, writing: RemixRoundName | null) {
  const [session, setSession] = useState(initial);
  const [view, setView] = useState(() => (writing ? roundNames.indexOf(writing) : openRound(initial)));
  const [busy, setBusy] = useState<"writing" | "saving" | null>(writing || !initial.rounds.length ? "writing" : null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const started = useRef(false);

  const writeRound = useCallback(async (round: number, steering: string | null) => {
    started.current = true;
    setBusy("writing");
    setFailure(null);
    setView(round);
    const result = await safely(write(initial.id, roundNames[round], steering));
    if (result.ok) setSession(result.data);
    else setFailure({ round, steering, message: result.error });
    setBusy(null);
  }, [initial.id]);

  useEffect(() => {
    // First visit writes round 1. A reload in the middle of writing waits for the same answer.
    if (started.current || (!writing && initial.rounds.length)) return;
    const timer = setTimeout(() => {
      void writeRound(writing ? roundNames.indexOf(writing) : 0, null);
    }, 0);
    return () => clearTimeout(timer);
  }, [initial.rounds.length, writeRound, writing]);

  const choose = async (round: number, variantId: string) => {
    if (busy) return;
    const goOn = round < roundNames.length - 1;
    const existing = session.rounds[round]?.pickedId === variantId;
    if (existing && goOn && session.rounds[round + 1]) return setView(round + 1);
    if (!existing) {
      setBusy("saving");
      setFailure(null);
      const result = await safely(pick(session.id, roundNames[round], variantId));
      setBusy(null);
      if (!result.ok) return toast.error("Couldn't save your pick", result.error);
      setSession(result.data);
    }
    if (goOn) await writeRound(round + 1, null);
  };

  /** Only the learned list is taken from the answer: a round may have been written in the meantime. */
  const changeLearned = async (from: Learned | null, to: Learned | null) => {
    const result = await safely(saveLearned(initial.id, from, to));
    if (result.ok) setSession((now) => ({ ...now, learned: result.data.learned }));
    else toast.error("Couldn't save that change", result.error);
    return result.ok;
  };

  return { session, view, setView, busy, failure, writeRound, choose, changeLearned };
}
