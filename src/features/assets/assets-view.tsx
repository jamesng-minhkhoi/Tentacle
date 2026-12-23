"use client";
import { useState } from "react";
import { AssetCard, AssetGrid, EmptyState, FileDrop, Page, PageHeader } from "@/components/shared";
import { Button, Menu } from "@/components/ui";
import { EditDialog, FolderDialog, QuoteDialog } from "./dialogs";
import type { AssetView } from "./labels";
import { useAssets } from "./use-assets";

type Open = { dialog: "quote"; start: string } | { dialog: "folder" } | { dialog: "edit"; asset: AssetView } | null;

export function AssetsView({ productId, slug, assets: saved }: { productId: string; slug: string; assets: AssetView[] }) {
  const { assets, images, uploading, upload, saveQuote, takeImage, edit, remove } = useAssets(productId, saved);
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const groups = [
    { title: "Just happened", items: assets.filter((a) => a.isNew) },
    { title: "Everything else", items: assets.filter((a) => !a.isNew) },
  ];

  const add = (choose: () => void) => (
    <Menu trigger={<Button variant="primary" loading={uploading > 0}>{uploading > 0 ? `Adding ${uploading}` : "Add files"}</Button>} items={[
      { label: "Choose files", onSelect: choose },
      { label: "Save a quote", onSelect: () => setOpen({ dialog: "quote", start: "" }) },
      ...(images.length ? [{ label: `From your folder (${images.length})`, onSelect: () => setOpen({ dialog: "folder" }) }] : []),
    ]} />
  );

  return (
    <FileDrop accept="image/png,image/jpeg,image/webp,video/mp4,video/quicktime" label="Drop to add to Assets"
      onFiles={upload} onText={(start) => setOpen((now) => now ?? { dialog: "quote", start: start.slice(0, 1000) })}>
      {(choose) => (
        <Page>
          <PageHeader title="Assets" description="Click anything to make a post from it." actions={assets.length > 0 && add(choose)} />
          {assets.length === 0 && (
            <EmptyState title="Nothing here yet" action={add(choose)}
              description="Start with your logo and a few screenshots. Drop them anywhere on this page, or paste something a user said." />
          )}
          {groups.map(({ title, items }) => items.length > 0 && (
            <AssetGrid key={title} title={title}>
              {items.map((asset) => (
                <AssetCard key={asset.id} href={`/p/${slug}/socials/queue?asset=${encodeURIComponent(asset.id)}`} name={asset.name} detail={asset.detail}
                  kind={asset.kind} file={asset.file} mime={asset.mime} text={asset.text} isNew={asset.isNew}
                  menu={[
                    { label: "Edit", icon: "pencil", onSelect: () => setOpen({ dialog: "edit", asset }) },
                    { label: "Remove", icon: "trash", danger: true, onSelect: () => remove(asset) },
                  ]} />
              ))}
            </AssetGrid>
          ))}
          {open?.dialog === "quote" && <QuoteDialog start={open.start} onSave={saveQuote} onClose={close} />}
          {open?.dialog === "folder" && <FolderDialog images={images} onAdd={takeImage} onClose={close} />}
          {open?.dialog === "edit" && <EditDialog asset={open.asset} onSave={(name, kind) => edit(open.asset, name, kind)} onClose={close} />}
        </Page>
      )}
    </FileDrop>
  );
}
