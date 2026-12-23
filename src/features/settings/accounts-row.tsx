"use client";
import { useOptimistic, useTransition } from "react";
import { SettingsRow, StatusChip } from "@/components/shared";
import { Checkbox, Link, Stack, Text, toast } from "@/components/ui";
import { serviceLabel } from "@/lib/services";
import { setChannelProduct } from "./actions";
import { lost } from "./use-save";

export type Account = { id: string; name: string; service: string; disconnected: boolean; mine: boolean };

export function AccountsRow({ productId, productName, accounts, buffer }: { productId: string; productName: string; /** Free ones and this product's own. */ accounts: Account[]; /** Whether Buffer is connected. */ buffer: boolean }) {
  const [, start] = useTransition();
  const [shown, set] = useOptimistic(accounts, (all, { id, mine }: { id: string; mine: boolean }) => all.map((a) => (a.id === id ? { ...a, mine } : a)));
  const pick = ({ id, name }: Account, mine: boolean, undoable = true) => start(async () => {
    set({ id, mine });
    const result = await setChannelProduct(id, mine ? productId : null).catch(() => lost);
    if (!result.ok) return void toast.error("That account wasn't changed", result.error);
    if (undoable) toast.undo({ title: mine ? `${productName} posts from ${name}` : `${productName} no longer posts from ${name}`, onUndo: () => pick({ id, name } as Account, !mine, false) });
  });
  const own = shown.filter((a) => a.mine);
  return (
    <SettingsRow icon="account" name="Accounts" value={own.map((a) => a.name).join(", ") || "None yet"} status={own.some((a) => a.disconnected) && <StatusChip object="channel" state="disconnected" />}>
      <Text variant="small" tone="secondary">
        {buffer ? "Pick the accounts this product posts from. An account belongs to one product, so accounts used by another product aren't listed." : <>Accounts come from Buffer. <Link href="/settings?open=API%20key">Connect Buffer in Settings</Link> first.</>}
      </Text>
      {buffer && !shown.length && <Text variant="small" tone="secondary">No free accounts. Add one in Buffer, then refresh the accounts in <Link href="/settings">Settings</Link>.</Text>}
      {shown.length > 0 && (
        <Stack gap={0}>
          {shown.map((a) => <Checkbox key={a.id} label={a.name} hint={a.disconnected ? `${serviceLabel(a.service)} · Reconnect it in Buffer` : serviceLabel(a.service)} checked={a.mine} onCheckedChange={(mine) => pick(a, mine)} />)}
        </Stack>
      )}
    </SettingsRow>
  );
}
