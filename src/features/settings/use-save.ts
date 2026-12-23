"use client";
import { useState, useTransition } from "react";
import type { Result } from "@/lib/types";

export const lost = { ok: false as const, error: "Couldn't reach Tentacle. Check that it is still running." };

/** Runs one save at a time and keeps what went wrong. `save` resolves true once it worked. */
export function useSave<V, T>(work: (value: V) => Promise<Result<T>>, done: (data: T) => void) {
  const [saving, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const save = (value: V) => new Promise<boolean>((resolve) => {
    setError(null);
    start(async () => {
      const result = await work(value).catch(() => lost);
      resolve(result.ok);
      if (result.ok) done(result.data);
      else setError(result.error);
    });
  });
  return { saving, error: saving ? null : error, save };
}
