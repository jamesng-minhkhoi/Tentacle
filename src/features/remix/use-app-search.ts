"use client";
import { useEffect, useState } from "react";
import type { FoundApp } from "@/lib/four-apps";
import { findApps } from "./apps-actions";
import { safely } from "./use-remix";

/** Waits for a pause in typing, and never shows the answer to an older search. */
export function useAppSearch() {
  const [words, setWords] = useState("");
  const [found, setFound] = useState<{ words: string; apps: FoundApp[]; problem?: string } | null>(null);
  const term = words.trim();

  useEffect(() => {
    if (term.length < 2) return;
    let stale = false;
    const timer = setTimeout(async () => {
      const result = await safely(findApps(term));
      if (!stale) setFound(result.ok ? { words: term, apps: result.data } : { words: term, apps: [], problem: result.error });
    }, 400);
    return () => { stale = true; clearTimeout(timer); };
  }, [term]);

  const current = found?.words === term ? found : null;
  return { words, setWords, results: current?.apps ?? null, problem: current?.problem, busy: term.length > 1 && !current };
}
