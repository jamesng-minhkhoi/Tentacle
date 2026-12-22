"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { StaleNotice } from "@/components/shared";
import { formatDateTime, localZone } from "@/lib/when";
import { readRevenueCat } from "./actions";

/** Reads RevenueCat once per visit, behind the numbers already on screen. The server skips it when they are recent. */
export function FreshRevenue({ productIds, fetchedAt }: { productIds: string[]; fetchedAt: number }) {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const ids = productIds.join(" ");
  useEffect(() => {
    let left = false;
    const timer = setTimeout(async () => {
      const result = await readRevenueCat(ids.split(" ")).catch(() => ({ ok: false as const }));
      if (left) return;
      setFailed(!result.ok);
      if (result.ok && result.data) router.refresh();
    });
    return () => { left = true; clearTimeout(timer); };
  }, [ids, router]);
  return failed && <StaleNotice lastSynced={formatDateTime(fetchedAt, localZone())} />;
}
