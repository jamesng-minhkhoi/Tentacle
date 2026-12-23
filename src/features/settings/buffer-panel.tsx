"use client";
import { useState, useTransition } from "react";
import { ConfirmDialog, KeyForm, SettingsPanel, SettingsRow, StatusChip, useCloseRow } from "@/components/shared";
import { IconButton, Inline, Link, Menu, Text, toast } from "@/components/ui";
import { serviceLabel } from "@/lib/services";
import type { BufferConnection } from "@/server/connections";
import { forgetKey, reloadChannels, saveKey } from "./actions";
import { bufferLabels, keychain, serviceIcon } from "./labels";
import { useSave } from "./use-save";

type Account = { id: string; name: string; service: string; disconnected: boolean; /** The product that posts from it. */ owner: string | null };

function BufferMenu() {
  const [refreshing, start] = useTransition();
  const [leaving, setLeaving] = useState(false);
  const refresh = () => start(async () => {
    const result = await reloadChannels();
    if (result.ok) toast.success("Accounts are up to date");
    else toast.error("Couldn't refresh accounts", result.error);
  });
  const disconnect = async () => {
    const result = await forgetKey();
    if (!result.ok) throw new Error(result.error);
  };
  return (
    <>
      <Menu trigger={<IconButton icon="more" label="Buffer actions" variant="quiet" loading={refreshing} />} items={[
        { label: "Refresh accounts", icon: "retry", onSelect: refresh },
        { label: "Disconnect Buffer", icon: "close", danger: true, onSelect: () => setLeaving(true) },
      ]} />
      <ConfirmDialog open={leaving} onOpenChange={setLeaving} danger title="Disconnect Buffer?" confirmLabel="Disconnect" onConfirm={disconnect}
        description="Tentacle forgets the key, and you need to paste it again to reconnect. Posts already in Buffer still go out." />
    </>
  );
}

export function BufferPanel({ state, problem, accounts }: { state: BufferConnection["state"]; problem: string | null; accounts: Account[] }) {
  const close = useCloseRow();
  const stored = state !== "not-connected";
  const { saving, error, save } = useSave(saveKey, ({ channels }) => {
    close();
    toast.success("Buffer connected", channels ? `${channels} account${channels === 1 ? "" : "s"} found` : "No accounts yet. Add one in Buffer");
  });
  return (
    <SettingsPanel icon="buffer" title="Buffer" description="Publishes your posts, also when this Mac is off"
      action={<Inline gap={1}><StatusChip object="connection" state={saving ? "checking" : bufferLabels[state]} />{stored && <BufferMenu />}</Inline>}>
      <SettingsRow icon="key" name="API key" value={stored ? keychain : "Not added"}>
        <KeyForm label="API key" stored={stored} saving={saving} error={saving ? null : error ?? problem} onSave={save} />
        <Text variant="small" tone="secondary">
          Create a key in Buffer under <Link href="https://publish.buffer.com/settings/api" external>Settings, API</Link>. Allow it to read and write posts, read your account, read and write assets, and read insights. Keys expire, so you may need to replace it later.
        </Text>
      </SettingsRow>
      {stored && accounts.map((a) => (
        <SettingsRow key={a.id} icon={serviceIcon(a.service)} name={a.name} value={`${serviceLabel(a.service)} · ${a.disconnected ? "Reconnect it in Buffer" : a.owner ?? "No product"}`}
          status={a.disconnected && <StatusChip object="channel" state="disconnected" />} />
      ))}
    </SettingsPanel>
  );
}
