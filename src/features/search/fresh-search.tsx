"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Notice, Text } from "@/components/ui";
import { readSearch } from "./actions";

/** Reads what is due once per visit, behind the numbers already on screen: the quick parts first, then the slow ones. */
export function FreshSearch({ productId }: { productId: string }) {
  const router = useRouter();
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    let left = false;
    const timer = setTimeout(async () => {
      const failures: string[] = [];
      for (const part of ["quick", "slow"] as const) {
        const result = await readSearch(productId, part).catch(() => ({ ok: false as const, error: "Couldn't reach Tentacle. Check that it is still running." }));
        if (left) return;
        failures.push(...(result.ok ? result.data.failed : [result.error]));
        if (result.ok && result.data.changed) router.refresh();
      }
      setFailed(failures[0] ?? null);
    });
    return () => { left = true; clearTimeout(timer); };
  }, [productId, router]);
  if (failed === null) return null;
  return <Notice open><Text variant="small" tone="secondary">{`${failed} Showing what was read before.`}</Text></Notice>;
}
