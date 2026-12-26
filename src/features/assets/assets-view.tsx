"use client";
import { useState } from "react";
import { AssetCard, AssetGrid, EmptyState, FileDrop, Page, PageHeader } from "@/components/shared";
import { Button, Menu } from "@/components/ui";
import { EditDialog, FolderDialog } from "./dialogs";
import type { AssetView } from "./labels";
import { useAssets } from "./use-assets";

export function AssetsView({ productId, slug, assets: saved }: { productId: string; slug: string; assets: AssetView[] }) {
  const { assets, images, uploading, upload, takeImage, edit, remove } = useAssets(productId, saved);
  const [editing, setEditing] = useState<AssetView | null>(null);

  const [folderOpen, setFolderOpen] = useState(false);
  const label = uploading > 0 ? `Adding ${uploading}` : "Add files";

  const add = (choose: () => void) => images.length ? (
    <Menu trigger={<Button variant="primary" loading={uploading > 0}>{label}</Button>} items={[
      { label: "Choose files", onSelect: choose },
      { label: `From your folder (${images.length})`, onSelect: () => setFolderOpen(true) },
    ]} />
  ) : <Button variant="primary" loading={uploading > 0} onClick={choose}>{label}</Button>;

  return (
    <FileDrop accept="image/png,image/jpeg,image/webp,video/mp4,video/quicktime" label="Drop to add to Assets" onFiles={upload}>
      {(choose) => (
        <Page>
          <PageHeader title="Assets" description="Click anything to make a post from it." actions={assets.length > 0 && add(choose)} />
          {assets.length === 0 ? (
            <EmptyState title="Nothing here yet" action={add(choose)}
              description="Start with your logo and a few screenshots. Drop them anywhere on this page." />
          ) : (
            <AssetGrid>
              {assets.map((asset) => (
                <AssetCard key={asset.id} href={`/p/${slug}/socials/queue?asset=${encodeURIComponent(asset.id)}`} name={asset.name} detail={asset.detail}
                  kind={asset.kind} file={asset.file} mime={asset.mime} text={asset.text}
                  menu={[
                    { label: "Edit", icon: "pencil", onSelect: () => setEditing(asset) },
                    { label: "Remove", icon: "trash", danger: true, onSelect: () => remove(asset) },
                  ]} />
              ))}
            </AssetGrid>
          )}
          {folderOpen && <FolderDialog images={images} onAdd={takeImage} onClose={() => setFolderOpen(false)} />}
          {editing && <EditDialog asset={editing} onSave={(name, kind) => edit(editing, name, kind)} onClose={() => setEditing(null)} />}
        </Page>
      )}
    </FileDrop>
  );
}
