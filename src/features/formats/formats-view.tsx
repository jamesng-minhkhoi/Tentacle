"use client";
import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition, type ReactNode } from "react";
import { FormatCard, FormatExample, FormatGrid, Page, PageHeader } from "@/components/shared";
import { Button, Inline, Pill, Stack, Text, toast, type IconName } from "@/components/ui";
import { channelLabels, channelNames, type ChannelName } from "@/lib/channels";
import { evidenceFor } from "@/lib/format-evidence";
import { formatTypes } from "@/lib/remix-rules";
import type { Format, MediaItem } from "@/lib/types";
import { removeFormat } from "./actions";
import { AddPostDialog } from "./add-post-dialog";

type Item = Format & { image: MediaItem | null };
const channelIcons: Record<ChannelName, IconName> = { threads: "threads", reddit: "reddit", linkedin: "linkedin", x: "x" };
const pictureOf = (f: Item) => (f.type === "apps" ? "apps" as const : f.hasImage ? "screenshot" as const : undefined);
const labelOf = (f: Item) => (f.source === "starter" ? (f.channel === "reddit" ? "Yours to fill in" : "Example") : "Saved");

export function FormatsView({ slug, productName, channel, formats, hasChannelMemory, moreMenu, writing }: {
  slug: string; productName: string; channel: ChannelName; formats: Item[]; hasChannelMemory: boolean; moreMenu: ReactNode; writing: ReactNode;
}) {
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [, startTransition] = useTransition();
  const [shown, hide] = useOptimistic(formats, (list, id: string) => list.filter((f) => f.id !== id));
  const list = shown.filter((f) => f.channel === channel);
  const emptyChannel = list.length === 0 && !hasChannelMemory && channel !== "threads";

  const restore = (format: Item) => startTransition(async () => {
    const result = await removeFormat(format.id, false).catch(() => null);
    if (!result?.ok) toast.error(`Couldn't bring back ${format.name}`, result?.error);
  });
  const remove = (format: Item) => startTransition(async () => {
    hide(format.id);
    const result = await removeFormat(format.id, true).catch(() => null);
    if (!result?.ok) return toast.error(`Couldn't remove ${format.name}`, result?.error);
    toast.undo({ title: `Removed ${format.name}`, post: { media: format.image ?? undefined, text: format.example }, onUndo: () => restore(format) });
  });

  return (
    <Page>
      <PageHeader title="Formats" description={`${productName} · Socials`} actions={<>
        {moreMenu}
        <Button variant="primary" onClick={() => setAdding(true)}>+  Add posts you love</Button>
      </>} />
      <Inline gap={2}>
        {channelNames.map((ch) => (
          <Pill key={ch} icon={channelIcons[ch]} pressed={ch === channel}
            onClick={() => router.push(`/p/${slug}/socials/formats?channel=${ch}`, { scroll: false })}>
            {channelLabels[ch]}
          </Pill>
        ))}
      </Inline>
      {emptyChannel ? writing : (
        <Stack gap={6}>
          {list.length > 0 && (
            <Stack gap={3}>
              <FormatGrid>
                {list.map((f) => (
                  <FormatCard key={f.id} href={channel === "threads" ? `/p/${slug}/socials/remix?format=${encodeURIComponent(f.id)}` : undefined}
                    name={f.name} {...evidenceFor(f, formatTypes[f.type])} onRemove={() => remove(f)}>
                    <FormatExample label={labelOf(f)} text={f.example} media={f.image} picture={pictureOf(f)} />
                  </FormatCard>
                ))}
              </FormatGrid>
              {channel !== "threads" && (
                <Text variant="small" tone="secondary">{`Tentacle writes for Threads today. Writing for ${channelLabels[channel]} comes next.`}</Text>
              )}
            </Stack>
          )}
          {writing}
        </Stack>
      )}
      <AddPostDialog open={adding} channel={channel} onOpenChange={setAdding} onUndo={(id) => startTransition(async () => {
        const result = await removeFormat(id, true).catch(() => null);
        if (!result?.ok) toast.error("Couldn't undo", result?.error);
      })} />
    </Page>
  );
}
