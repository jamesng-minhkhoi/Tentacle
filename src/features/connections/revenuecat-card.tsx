"use client";
import { useState, useTransition } from "react";
import { ConnectionCard, KeyForm, StatusChip } from "@/components/shared";
import { Link, Stack, Text, toast } from "@/components/ui";
import type { saveRevenueKey } from "@/features/revenue";
import type { StateOf } from "@/lib/ontology";
import type { RevenueState } from "@/server/revenue";

const labels: Record<RevenueState, StateOf<"connection">> = { connected: "connected", "key-rejected": "key rejected", offline: "offline" };

function KeyHelp() {
  return (
    <Text variant="small" tone="secondary">
      In <Link href="https://app.revenuecat.com" external>RevenueCat</Link>, open this app&apos;s project, then API keys, and add a new secret key. Choose version V2 and allow only reading: overview metrics, charts and projects. Tentacle never changes anything in RevenueCat.
    </Text>
  );
}

/** One card per product, because a RevenueCat key opens one project. `state` null means no key yet. */
export function RevenueCatCard({ productId, productName, state, problem, project, onConnect }: { productId: string; productName: string; state: RevenueState | null; problem: string | null; project: string | null; onConnect: typeof saveRevenueKey }) {
  const [saving, start] = useTransition();
  const [rejected, setRejected] = useState<string | null>(null);
  const save = (key: string) => new Promise<boolean>((done) => {
    setRejected(null);
    start(async () => {
      const result = await onConnect(productId, key).catch(() => ({ ok: false as const, error: "Couldn't reach Tentacle. Check that it is still running." }));
      done(result.ok);
      if (!result.ok) return setRejected(result.error);
      toast.success("RevenueCat connected", `${productName} now shows ${result.data.project}'s revenue`);
    });
  });
  return (
    <ConnectionCard title={`RevenueCat for ${productName}`} description="MRR, paying users and churn" status={<StatusChip object="connection" state={saving ? "checking" : state ? labels[state] : "not connected"} />}>
      <KeyForm label="Secret key" stored={state !== null} saving={saving} error={saving ? null : rejected ?? problem} onSave={save} />
      <Stack gap={2}>
        <Text variant="small" tone="secondary">{state ? `Reads the project ${project ?? ""}. Stored in your macOS Keychain` : "Your key will be stored in your macOS Keychain"}</Text>
        {(state === null || state === "key-rejected") && <KeyHelp />}
      </Stack>
    </ConnectionCard>
  );
}
