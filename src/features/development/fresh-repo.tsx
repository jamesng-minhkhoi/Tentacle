"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ChartEmpty, ChartPanel, ErrorState, StaleNotice } from "@/components/shared";
import { formatDateTime, localZone } from "@/lib/when";
import { readGitHub } from "./actions";

const unreachable = "Couldn't reach Tentacle. Check that it's still running, then try again.";

/** Reads GitHub once per visit, behind the numbers already on screen. The server skips it when they are recent. */
export function FreshRepo({ productId, fetchedAt }: { productId: string; fetchedAt: number | null }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const read = useCallback(async () => {
    const result = await readGitHub(productId).catch(() => ({ ok: false as const, error: unreachable }));
    setError(result.ok ? null : result.error);
    if (result.ok && result.data) router.refresh();
  }, [productId, router]);
  useEffect(() => {
    const timer = setTimeout(() => void read());
    return () => clearTimeout(timer);
  }, [read]);

  if (fetchedAt !== null) return error && <StaleNotice lastSynced={formatDateTime(fetchedAt, localZone())} />;
  if (error) return <ErrorState title="Couldn't read this product's repo" description={error} onRetry={read} />;
  return <ChartPanel title="Reading GitHub"><ChartEmpty>The first time takes up to a minute. After that, this page opens right away.</ChartEmpty></ChartPanel>;
}
