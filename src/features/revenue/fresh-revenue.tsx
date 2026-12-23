"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { StaleNotice } from "@/components/shared";
import { Notice, Text } from "@/components/ui";
import { formatDateTime, localZone } from "@/lib/when";
import { readRevenue } from "./actions";

/** Reads RevenueCat and Polar once per visit, behind the numbers already on screen. The server skips what is recent. */
export function FreshRevenue({ productIds, fetchedAt }: { productIds: string[]; /** Null when nothing was read yet. */ fetchedAt: number | null }) {
  const router = useRouter();
  const [problem, setProblem] = useState<string | null>(null);
  const ids = productIds.join(" ");
  useEffect(() => {
    let left = false;
    const timer = setTimeout(async () => {
      const result = await readRevenue(ids.split(" ")).catch(() => ({ ok: false as const, error: "Couldn't reach Tentacle. Check that it is still running." }));
      if (left) return;
      setProblem(result.ok ? result.data.problem : result.error);
      if (result.ok && result.data.changed) router.refresh();
    });
    return () => { left = true; clearTimeout(timer); };
  }, [ids, router]);
  if (problem === null) return null;
  return fetchedAt === null ? <Notice open><Text variant="small" tone="secondary">{problem}</Text></Notice> : <StaleNotice lastSynced={formatDateTime(fetchedAt, localZone())} />;
}
