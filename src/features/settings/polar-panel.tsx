"use client";
import { useState } from "react";
import { ConfirmDialog, KeyForm, SettingsPanel, SettingsRow, StatusChip, useCloseRow } from "@/components/shared";
import { IconButton, Inline, Link, Menu, Text, toast } from "@/components/ui";
import { plural } from "@/lib/days";
import type { RevenueState } from "@/server/revenue";
import { forgetPolar, savePolarToken } from "./actions";
import { keychain, sourceLabels, tokenRow } from "./labels";
import { useSave } from "./use-save";

function PolarMenu() {
  const [leaving, setLeaving] = useState(false);
  const disconnect = async () => {
    const result = await forgetPolar();
    if (!result.ok) throw new Error(result.error);
  };
  return (
    <>
      <Menu trigger={<IconButton icon="more" label="Polar actions" variant="quiet" />} items={[{ label: "Disconnect Polar", icon: "close", danger: true, onSelect: () => setLeaving(true) }]} />
      <ConfirmDialog open={leaving} onOpenChange={setLeaving} danger title="Disconnect Polar?" confirmLabel="Disconnect" onConfirm={disconnect}
        description="Tentacle forgets the token, and Polar's sales leave every Revenue page until you paste one again. Nothing changes in Polar." />
    </>
  );
}

/** One token opens the whole Polar organization, so it is shared. Each product picks what it sells in its own settings. */
export function PolarPanel({ state, problem }: { state: RevenueState | null; problem: string | null }) {
  const close = useCloseRow();
  const { saving, error, save } = useSave(savePolarToken, ({ organization, items }) => {
    close();
    toast.success(`Polar connected to ${organization}`, items ? `${plural(items, "product")} found. Pick yours in each product's settings` : "No products there yet. Add one in Polar");
  });
  return (
    <SettingsPanel icon="polar" title="Polar" description="Sells your apps and subscriptions outside the app stores"
      action={<Inline gap={1}><StatusChip object="connection" state={saving ? "checking" : state ? sourceLabels[state] : "not connected"} />{state && <PolarMenu />}</Inline>}>
      <SettingsRow icon="key" name={tokenRow} value={state ? keychain : "Not added"}>
        <Text variant="small" tone="secondary">
          In <Link href="https://polar.sh/dashboard" external>Polar</Link>, open your organization&apos;s Settings, then Access Tokens, and create a token. Allow only reading: metrics, products and organizations. Tentacle can&apos;t sell, refund or change anything.
        </Text>
        <KeyForm label="Access token" placeholder="Starts with polar_oat_" stored={state !== null} saving={saving} error={saving ? null : error ?? problem} onSave={save} />
      </SettingsRow>
    </SettingsPanel>
  );
}
