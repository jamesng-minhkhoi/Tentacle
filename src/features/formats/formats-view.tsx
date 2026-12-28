"use client";
import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition } from "react";
import { EmptyState, ToneTable, FormatList, Workbench, WritingDialog } from "@/components/shared";
import { Button, Text, toast } from "@/components/ui";
import { CopyChannelMenu, FormatsWriting, RedditPlaces, parts, useMemory } from "@/features/memory";
import { channelLabels, type ChannelName } from "@/lib/channels";
import { writerSelection, writerCount } from "@/lib/memory-prompt";
import { evidenceFor } from "@/lib/format-evidence";
import type { Format, MediaItem, MemoryItem } from "@/lib/types";
import { createFormat, removeFormat } from "./actions";
import { Editor } from "./editor";

type Item = Format & { image: MediaItem | null };
type Named = { id: string; name: string };
type Props = {
  slug: string; product: Named & { icon: string | null }; channel: ChannelName; formats: Item[];
  selected?: string; library: boolean; items: MemoryItem[]; others: Named[];
};

function useFormats({ slug, channel, formats, selected }: Props) {
  const router = useRouter();
  const [creating, start] = useTransition();
  const [shown, hide] = useOptimistic(formats, (list, id: string) => list.filter(f => f.id !== id));
  const list = shown.filter(f => f.channel === channel);
  const current = list.find(f => f.id === selected) ?? list[0];
  const href = (ch: ChannelName, library: boolean, id?: string) => {
    const format = id ?? (ch === channel ? current : shown.find(f => f.channel === ch))?.id ?? "";
    return `/p/${slug}/socials/formats?` + new URLSearchParams({ channel: ch, format, view: library ? "library" : "formats" });
  };
  const create = () => start(async () => {
    const result = await createFormat(channel).catch(() => null);
    if (!result?.ok) return toast.error("Couldn’t add a format", result?.error);
    router.push(href(channel, false, result.data), { scroll: false });
  });
  const remove = (format: Item) => start(async () => {
    hide(format.id);
    const result = await removeFormat(format.id, true).catch(() => null);
    if (!result?.ok) return toast.error("Couldn’t remove format", result?.error);
    router.replace(href(channel, false, list.find(f => f.id !== format.id)?.id ?? ""), { scroll: false });
    toast.undo({ title: `Removed ${format.name}`, onUndo: async () => {
      const restored = await removeFormat(format.id, false).catch(() => null);
      if (!restored?.ok) return toast.error("Couldn’t restore format", restored?.error);
      router.replace(href(channel, false, format.id), { scroll: false });
    } });
  });
  return { current, list, href, creating, create, remove };
}

export function FormatsView(props: Props) {
  const { product, slug, channel, library, items, others } = props;
  const { current, list, href, creating, create, remove } = useFormats(props);
  const memory = useMemory(product.id, items);
  const [adding, setAdding] = useState<"hook" | "rule" | null>(null);
  const label = channelLabels[channel];
  const writing = (part: "hook" | "rule") => (
    <FormatsWriting memory={memory} channel={channel} formats={list} part={part} current={library ? undefined : current?.id} onAdd={() => setAdding(part)} />
  );
  const copy = !list.length && channel !== "threads" && !items.some(m => m.part === "hook" || m.part === "rule") &&
    <Button loading={memory.copying} onClick={() => void memory.copyThreads(channel)}>Copy from Threads</Button>;
  const budget = writerSelection(items, [], channel, current?.id);
  const rows = list.map(format => ({ format, reason: evidenceFor(format, "").reason, href: href(channel, false, format.id) }));
  const action = library ? <CopyChannelMenu productId={product.id} channel={channel} items={items} others={others} />
    : channel !== "threads" ? <Text variant="small" tone="secondary">Tentacle writes for Threads today. Writing for {label} comes next.</Text>
    : current && <Button variant="primary" href={`/p/${slug}/socials/remix?format=${encodeURIComponent(current.id)}`}>Write a post with this</Button>;
  return (
    <Workbench product={product.name} channel={channel} library={library} href={href} action={action}>
      {library ? <>
        {budget.count < budget.total && <Text variant="small" tone="secondary">{writerCount(budget)}</Text>}
        <ToneTable channel={channel} items={[...memory.of("voice"), ...memory.of("voice-example")]} onAdd={memory.add} onEdit={memory.edit}
          onRemove={memory.remove} onLimit={memory.limit} learning={memory.learning} onLearn={() => void memory.learn(channel)} />
        {writing("rule")}
        {writing("hook")}
        {channel === "reddit" && <RedditPlaces memory={memory} />}
        {copy}
      </> : <>
        <FormatList rows={rows} current={current?.id} onCreate={create} creating={creating} />
        {current ? <Editor key={current.id} format={current} product={slug} icon={product.icon}
          hooks={writing("hook")} rules={writing("rule")} onRemove={() => remove(current)} />
          : <EmptyState title={`Nothing for ${label} yet`} description={copy ? "Copy the formats, hooks and rules from Threads, then change what doesn’t fit." : "Add a new format to get started."} action={copy} />}
      </>}
      {adding && <WritingDialog part={adding} formats={list} current={current} max={parts[adding].max} channel={label}
        onSave={(text, scope) => memory.add(adding, text, channel, scope)} onClose={() => setAdding(null)} />}
    </Workbench>
  );
}
