"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ComposerFooter } from "@/components/shared";
import { Button, Text, TextButton, toast } from "@/components/ui";
import { formatAgo } from "@/lib/when";
import { syncAction } from "./actions";
import { retryPosts } from "./use-composer";
import { reportUnsent } from "./send-flow";

/** Shows what a sync just brought in. */
export function RefreshOnce() {
  const router = useRouter();
  useEffect(() => { router.refresh(); }, [router]);
  return null;
}

export function UnsentNote() {
  useEffect(reportUnsent, []);
  return null;
}

/** "Buffer checked 5m ago. Refresh" */
export function LastChecked({ checkedAt, now, zone }: { checkedAt: number | null; now: number; zone: string }) {
  const [checking, setChecking] = useState(false);
  const refresh = async () => {
    setChecking(true);
    try {
      const result = await syncAction(true);
      const error = result.ok ? result.data.error : result.error;
      if (error) toast.error("Couldn't refresh", error);
    } catch { toast.error("Couldn't refresh", "Try again."); } finally { setChecking(false); }
  };
  return (
    <ComposerFooter action={null}>
      <Text variant="small" tone="secondary">{checking ? "Checking Buffer…" : checkedAt ? `Buffer checked ${formatAgo(checkedAt, now, zone)}` : "Buffer not checked yet"}</Text>
      <TextButton disabled={checking} onClick={refresh}>Refresh</TextButton>
    </ComposerFooter>
  );
}

export function RetryButton({ ids }: { ids: string[] }) {
  const [busy, setBusy] = useState(false);
  const retry = async () => {
    setBusy(true);
    try { await retryPosts(ids); } catch { toast.error("Couldn't retry", "Check the queue before trying again."); } finally { setBusy(false); }
  };
  return <Button loading={busy} onClick={retry}>Retry</Button>;
}
