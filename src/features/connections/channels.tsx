"use client";
import { useOptimistic, useState, useTransition } from "react";
import { ChannelRow, ChannelSection, ChoiceMenu, ConfirmDialog, StatusChip } from "@/components/shared";
import { IconButton, Menu, Text, toast } from "@/components/ui";
import { serviceLabel } from "@/lib/services";
import type { Channel } from "@/lib/types";
import { forgetKey, reloadChannels, setChannelProduct } from "./actions";

type ProductName = { id: string; name: string };
const none = "none";
const handles = ["threads", "twitter", "instagram", "tiktok"];

function channelName({ service, name, displayName }: Channel) {
  return handles.includes(service) ? `@${name.replace(/^@/, "")}` : displayName || name;
}

function ChannelLine({ channel, products }: { channel: Channel; products: ProductName[] }) {
  const [, start] = useTransition();
  const known = products.some((p) => p.id === channel.productId) ? channel.productId ?? none : none;
  const [shown, setShown] = useOptimistic(known);
  const nameOf = (id: string) => products.find((p) => p.id === id)?.name;
  const assign = (next: string, undoTo?: string) => start(async () => {
    setShown(next);
    const result = await setChannelProduct(channel.id, next === none ? null : next);
    if (!result.ok) return toast.error(result.error);
    if (undoTo === undefined) return;
    const who = channelName(channel);
    toast.undo({ title: next === none ? `${who} has no product now` : `${who} now belongs to ${nameOf(next)}`, onUndo: () => assign(undoTo) });
  });
  return (
    <ChannelRow service={channel.service} name={channelName(channel)} meta={channel.disconnected ? `${serviceLabel(channel.service)} · Reconnect it in Buffer` : serviceLabel(channel.service)}
      status={channel.disconnected && <StatusChip object="channel" state="disconnected" />}
      action={<ChoiceMenu value={shown} options={[...products.map((p) => ({ value: p.id, label: p.name })), { value: none, label: "No product" }]} onChange={(next) => { if (next !== shown) assign(next, shown); }} />} />
  );
}

export function Channels({ channels, products }: { channels: Channel[]; products: ProductName[] }) {
  const [refreshing, start] = useTransition();
  const [leaving, setLeaving] = useState(false);
  const refresh = () => start(async () => {
    const result = await reloadChannels();
    if (result.ok) toast.success("Channels are up to date");
    else toast.error("Couldn't refresh channels", result.error);
  });
  const disconnect = async () => {
    const result = await forgetKey();
    if (!result.ok) throw new Error(result.error);
  };
  return (
    <>
      <ChannelSection title="Which channel belongs to which product" description="New accounts you add in Buffer show up here"
        action={<Menu trigger={<IconButton icon="more" label="Buffer actions" variant="quiet" loading={refreshing} />} items={[
          { label: "Refresh channels", icon: "retry", onSelect: refresh },
          { label: "Disconnect Buffer", icon: "close", danger: true, onSelect: () => setLeaving(true) },
        ]} />}>
        {channels.map((c) => <ChannelLine key={c.id} channel={c} products={products} />)}
      </ChannelSection>
      {channels.length === 0 && <Text variant="small" tone="secondary">No channels yet. Add one in Buffer, then refresh.</Text>}
      <ConfirmDialog open={leaving} onOpenChange={setLeaving} danger title="Disconnect Buffer?" confirmLabel="Disconnect" onConfirm={disconnect}
        description="Tentacle forgets the key, and you need to paste it again to reconnect. Posts already in Buffer still go out." />
    </>
  );
}
