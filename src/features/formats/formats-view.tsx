"use client";
import { useOptimistic, useState, useTransition } from "react";
import { EmptyState, FormatCard, FormatExample, FormatGrid, Page, PageHeader } from "@/components/shared";
import { Button, Inline, Pill, toast } from "@/components/ui";
import { evidenceFor } from "@/lib/format-evidence";
import { formatTypes } from "@/lib/remix-rules";
import type { Format, MediaItem } from "@/lib/types";
import { removeFormat } from "./actions";
import { AddPostDialog } from "./add-post-dialog";

type Item = Format & { image: MediaItem | null };
const tabs = ["All", "Text", "Slideshows", "Video", "Memes", "Saved"] as const;
type Tab = (typeof tabs)[number];
const pictureOf = (f: Item) => (f.type === "apps" ? "apps" as const : f.hasImage ? "screenshot" as const : undefined);

function Later({ tab, onBack }: { tab: Tab; onBack: () => void }) {
  return (
    <EmptyState title={`${tab}.`} muted="Not in this version." description="Today you can write Threads posts: threads, one-part posts, and a picture with them."
      action={<Button onClick={onBack}>See text formats</Button>} />
  );
}

export function FormatsView({ slug, productName, formats }: { slug: string; productName: string; formats: Item[] }) {
  const [tab, setTab] = useState<Tab>("Text");
  const [adding, setAdding] = useState(false);
  const [, startTransition] = useTransition();
  const [shown, hide] = useOptimistic(formats, (list, id: string) => list.filter((f) => f.id !== id));
  const list = tab === "Saved" ? shown.filter((f) => f.source !== "starter") : shown;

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
      <PageHeader title="Formats" description={`${productName} · Socials`} actions={<Button variant="primary" onClick={() => setAdding(true)}>+  Add posts you love</Button>} />
      <Inline gap={2}>{tabs.map((t) => <Pill key={t} pressed={t === tab} onClick={() => setTab(t)}>{t}</Pill>)}</Inline>
      {tab === "All" || tab === "Text" || tab === "Saved" ? (
        list.length > 0 ? (
          <FormatGrid>
            {list.map((f) => (
              <FormatCard key={f.id} href={`/p/${slug}/socials/remix?format=${encodeURIComponent(f.id)}`} name={f.name} {...evidenceFor(f, formatTypes[f.type])} onRemove={() => remove(f)}>
                <FormatExample label={f.source === "starter" ? "Example" : "Saved"} text={f.example} media={f.image} picture={pictureOf(f)} />
              </FormatCard>
            ))}
          </FormatGrid>
        ) : <EmptyState title="Nothing saved yet." muted="See a post you wish you’d made?" description="Add it here and its format joins your bank, ready to remix." />
      ) : <Later tab={tab} onBack={() => setTab("Text")} />}
      <AddPostDialog open={adding} onOpenChange={setAdding} onAdded={() => setTab("Saved")} onUndo={(id) => startTransition(async () => {
        const result = await removeFormat(id, true).catch(() => null);
        if (!result?.ok) toast.error("Couldn't undo", result?.error);
      })} />
    </Page>
  );
}
