"use client";
import { useEffect, useRef, useState } from "react";
import { StaleNotice } from "@/components/shared";
import { formatDateTime, localZone } from "@/lib/when";
import { refreshNumbers } from "./actions";

/** Asks Buffer for newer numbers once per visit. The server skips it when they are recent. */
export function FreshNumbers() {
  const asked = useRef(false);
  const [stale, setStale] = useState<string | null>(null);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    void refreshNumbers().then((result) => {
      if (!result.ok || !result.data.error) return;
      if (result.data.syncedAt) setStale(formatDateTime(result.data.syncedAt, localZone()));
    }).catch(() => undefined);
  }, []);
  return stale && <StaleNotice lastSynced={stale} />;
}
