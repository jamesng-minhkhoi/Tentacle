"use client";
import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useTransition } from "react";
import { SettingsRow, StatusChip } from "@/components/shared";
import { Checkbox, Link, Stack, Text, toast } from "@/components/ui";
import { plural } from "@/lib/days";
import type { PolarItem } from "@/lib/revenue";
import type { RevenueState } from "@/server/revenue";
import { readPolarItems, setPolarItem } from "./actions";
import { sourceLabels, tokenRow } from "./labels";
import { lost } from "./use-save";

type Choice = PolarItem & { mine: boolean };
const sharedSettings = `/settings?open=${encodeURIComponent(tokenRow)}`;

/** Looks for new Polar products once per visit. The server skips it when the list is recent, and the chip says when it failed. */
function useNewItems(connected: boolean) {
  const router = useRouter();
  useEffect(() => {
    if (!connected) return;
    let left = false;
    const timer = setTimeout(async () => {
      const result = await readPolarItems().catch(() => lost);
      if (!left && (!result.ok || result.data)) router.refresh();
    });
    return () => { left = true; clearTimeout(timer); };
  }, [connected, router]);
}

export function PolarRow({ productId, productName, state, choices }: { productId: string; productName: string; /** Null when Polar isn't connected. */ state: RevenueState | null; /** Free ones and this product's own. */ choices: Choice[] }) {
  useNewItems(state !== null);
  const [, start] = useTransition();
  const [shown, set] = useOptimistic(choices, (all, { id, mine }: { id: string; mine: boolean }) => all.map((c) => (c.id === id ? { ...c, mine } : c)));
  const pick = ({ id, name }: Pick<Choice, "id" | "name">, mine: boolean, undoable = true) => start(async () => {
    set({ id, mine });
    const result = await setPolarItem(productId, id, mine).catch(() => lost);
    if (!result.ok) return void toast.error("That wasn't changed", result.error);
    if (undoable) toast.undo({ title: mine ? `${name} now counts for ${productName}` : `${name} no longer counts for ${productName}`, onUndo: () => pick({ id, name }, !mine, false) });
  });
  const own = shown.filter((c) => c.mine).length;
  return (
    <SettingsRow icon="polar" name="Polar" value={!state ? "Sales from your own checkout" : own ? plural(own, "product") : "None picked yet"} status={<StatusChip object="connection" state={state ? sourceLabels[state] : "not connected"} />}>
      {!state ? <Text variant="small" tone="secondary"><Link href={sharedSettings}>Connect Polar in shared Settings</Link> first. Then pick what you sell there for this product.</Text> : <>
        <Text variant="small" tone="secondary">Pick what you sell on Polar for this product. A Polar product belongs to one product here. Ones already used by another product aren&apos;t listed.</Text>
        {shown.length > 0 && <Stack gap={0}>{shown.map((c) => <Checkbox key={c.id} label={c.name} hint={c.archived ? `${c.about} · Archived in Polar` : c.about} checked={c.mine} onCheckedChange={(mine) => pick(c, mine)} />)}</Stack>}
        <Text variant="small" tone="secondary">{!shown.length && "Nothing to pick yet. "}New products you add in Polar show up here. The key is in <Link href={sharedSettings}>shared Settings</Link>.</Text>
      </>}
    </SettingsRow>
  );
}
