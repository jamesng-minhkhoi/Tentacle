"use client";
import { useState, useTransition } from "react";
import { ConnectionCard, KeyForm, StatusChip } from "@/components/shared";
import { Link, Stack, Text, toast } from "@/components/ui";
import type { StateOf } from "@/lib/ontology";
import type { BufferConnection } from "@/server/connections";
import { saveKey } from "./actions";

const labels: Record<BufferConnection["state"], StateOf<"connection">> = {
  "not-connected": "not connected", connected: "connected", "key-rejected": "key rejected", offline: "offline",
};

function KeyHelp() {
  return (
    <Text variant="small" tone="secondary">
      Create a key in Buffer under <Link href="https://publish.buffer.com/settings/api" external>Settings, API</Link>. Allow it to read and write posts, read your account, read and write assets, and read insights. Keys expire, so you may need to replace it later.
    </Text>
  );
}

export function BufferCard({ state, problem }: { state: BufferConnection["state"]; problem: string | null }) {
  const [saving, start] = useTransition();
  const [rejected, setRejected] = useState<string | null>(null);
  const stored = state !== "not-connected";
  const save = (key: string) => new Promise<boolean>((done) => {
    setRejected(null);
    start(async () => {
      const result = await saveKey(key).catch(() => ({ ok: false as const, error: "Couldn't reach Tentacle. Check that it is still running." }));
      done(result.ok);
      if (!result.ok) return setRejected(result.error);
      const { channels } = result.data;
      toast.success("Buffer connected", channels ? `${channels} channel${channels === 1 ? "" : "s"} found` : "No channels yet. Add one in Buffer");
    });
  });
  return (
    <ConnectionCard title="Buffer" description="Publishes your posts, also when this Mac is off" status={<StatusChip object="connection" state={saving ? "checking" : labels[state]} />}>
      <KeyForm label="API key" stored={stored} saving={saving} error={saving ? null : rejected ?? problem} onSave={save} />
      <Stack gap={2}>
        <Text variant="small" tone="secondary">{stored ? "Stored in your macOS Keychain" : "Your key will be stored in your macOS Keychain"}</Text>
        {(state === "not-connected" || state === "key-rejected") && <KeyHelp />}
      </Stack>
    </ConnectionCard>
  );
}
