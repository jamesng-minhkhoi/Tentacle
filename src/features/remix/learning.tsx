"use client";
import { startTransition, useOptimistic } from "react";
import { LearnedItem, LearnedPanel } from "@/components/shared";
import { toast } from "@/components/ui";
import { channelLabels, type ChannelName } from "@/lib/channels";
import type { Learned, MemoryItem } from "@/lib/types";
import { changeKnown } from "./actions";
import { safely, type Step } from "./use-remix";

const partNames = { context: "Context", rule: "Rule" };
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

function noteFor(step: Step, productName: string, channel: ChannelName) {
  if (step !== "look") return "Each pick teaches it something. You’ll see it here. Click anything that’s wrong to fix it.";
  return `Saved to ${productName}’s rules for ${channelLabels[channel]} when you finish.`;
}

/** What Remix knows and what it just learned. Everything can be fixed or removed. */
export function Learning({ productId, productName, channel = "threads", step, known, learned, disabled, onChange }: {
  productId: string; productName: string; channel?: ChannelName; step: Step; known: MemoryItem | null; learned: Learned[]; disabled: boolean; onChange: (from: Learned | null, to: Learned | null) => Promise<boolean>;
}) {
  const [shownKnown, showKnown] = useOptimistic(known);
  const [items, showItems] = useOptimistic(learned);

  const change = (next: MemoryItem | null, request: Parameters<typeof changeKnown>[2], after?: () => void) => startTransition(async () => {
    if (!known) return;
    showKnown(next);
    const result = await safely(changeKnown(productId, known.id, request));
    if (result.ok) after?.();
    else toast.error("Couldn't save that change", result.error);
  });
  const removeKnown = (item: MemoryItem) => change(null, { removed: true }, () => toast.undo({
    title: `Removed “${item.text}”`,
    onUndo: () => void safely(changeKnown(productId, item.id, { removed: false })).then((r) => { if (!r.ok) toast.error("Couldn't undo", r.error); }),
  }));
  const fix = (item: Learned, text: string) => startTransition(async () => {
    const fixed = { ...item, text, evidence: "you fixed this" };
    showItems(learned.map((l) => (l === item ? fixed : l)));
    await onChange(item, fixed);
  });
  const remove = (item: Learned) => startTransition(async () => {
    showItems(learned.filter((l) => l !== item));
    if (await onChange(item, null)) toast.undo({ title: `Removed “${item.text}”`, onUndo: () => void onChange(null, item) });
  });

  return (
    <LearnedPanel title={`Learning about ${productName}`} note={noteFor(step, productName, channel)}>
      {shownKnown && (
        <LearnedItem text={shownKnown.text} source={`Context · ${lowerFirst(shownKnown.evidence)}`} maxLength={200} disabled={disabled}
          onSave={(text) => change({ ...shownKnown, text }, { text })} onRemove={() => removeKnown(shownKnown)} />
      )}
      {items.map((item) => (
        <LearnedItem key={`${item.part}-${item.text}`} text={item.text} source={`${partNames[item.part]} · ${item.evidence}`} maxLength={200} disabled={disabled}
          onSave={(text) => fix(item, text)} onRemove={() => remove(item)} />
      ))}
    </LearnedPanel>
  );
}
