"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AssetCard, AssetGrid, AssetSplitLayout, AssetVersionPanel, EmptyState, FileDrop, Page, PageHeader } from "@/components/shared";
import { Button, Menu } from "@/components/ui";
import { versionSummary } from "@/lib/asset-versions";
import type { Asset } from "@/lib/types";
import { EditDialog, FolderDialog } from "./dialogs";
import { useAssets } from "./use-assets";

export function AssetsView({ productId, productName, productLanguages, slug, assets: saved }: {
  productId: string; productName: string; productLanguages: string[]; slug: string; assets: Asset[];
}) {
  const router = useRouter();
  const a = useAssets(productId, saved);
  const [editing, setEditing] = useState<Asset | null>(null);
  const [openRootId, setOpenRootId] = useState<string | null>(null);
  const [folderOpen, setFolderOpen] = useState(false);

  const openCard = openRootId ? a.cards.find((c) => c.root.id === openRootId || c.versions.some((v) => v.id === openRootId)) : null;
  const label = a.uploading > 0 ? `Adding ${a.uploading}` : "Add files";
  const postHref = (id: string) => `/p/${slug}/socials/queue?asset=${encodeURIComponent(id)}`;
  const selectCard = (rootId: string) => { a.clearUncertain(); setOpenRootId(rootId === openRootId ? null : rootId); };

  const add = (choose: () => void) => a.images.length ? (
    <Menu trigger={<Button variant="primary" loading={a.uploading > 0}>{label}</Button>} items={[
      { label: "Choose files", onSelect: choose },
      { label: `From your folder (${a.images.length})`, onSelect: () => setFolderOpen(true) },
    ]} />
  ) : <Button variant="primary" loading={a.uploading > 0} onClick={choose}>{label}</Button>;

  const panel = openCard ? (
    <AssetVersionPanel
      root={openCard.root}
      versions={openCard.versions}
      productLanguages={productLanguages}
      productName={productName}
      postHref={postHref(openCard.root.id)}
      uploading={a.versionBusy}
      uncertainNote={a.uncertainNote}
      onClose={() => { a.clearUncertain(); setOpenRootId(null); }}
      onAddFiles={(files) => void a.addVersions(openCard.root.id, files)}
      onAddForLanguage={(lang, file) => void a.addVersions(openCard.root.id, [file], lang)}
      onRelabel={(asset, lang) => a.relabelVersion(asset, lang)}
      onRemoveVersion={(asset) => a.removeVersion(asset)}
      menu={[
        { label: "Edit details", icon: "pencil", onSelect: () => setEditing(openCard.root) },
        { label: "Remove picture", icon: "trash", danger: true, onSelect: () => { a.remove(openCard.root); setOpenRootId(null); } },
      ]}
    />
  ) : undefined;

  return (
    <FileDrop accept="image/png,image/jpeg,image/webp,video/mp4,video/quicktime" label="Drop to add to Assets" onFiles={a.upload}>
      {(choose) => (
        <Page>
          <PageHeader title="Assets" description="Click a picture to manage its languages, or make a post from it." actions={a.cards.length > 0 && add(choose)} />
          {a.cards.length === 0 ? (
            <EmptyState title="Nothing here yet" action={add(choose)}
              description="Start with your logo and a few screenshots. Drop them anywhere on this page." />
          ) : (
            <AssetSplitLayout panel={panel}>
              <AssetGrid>
                {a.cards.map(({ root, versions }) => (
                  <AssetCard key={root.id} onClick={() => selectCard(root.id)} selected={openCard?.root.id === root.id}
                    name={root.name} detail={versionSummary(versions, productLanguages)}
                    kind={root.kind} file={root.file} mime={root.mime} text={root.text}
                    menu={[
                      { label: "Make a post from it", icon: "posts", onSelect: () => router.push(postHref(root.id)) },
                      { label: "Edit", icon: "pencil", onSelect: () => setEditing(root) },
                      { label: "Remove", icon: "trash", danger: true, onSelect: () => { a.remove(root); if (openRootId === root.id) setOpenRootId(null); } },
                    ]} />
                ))}
              </AssetGrid>
            </AssetSplitLayout>
          )}
          {folderOpen && <FolderDialog images={a.images} onAdd={a.takeImage} onClose={() => setFolderOpen(false)} />}
          {editing && <EditDialog asset={editing} onSave={(name, kind) => a.edit(editing, name, kind)} onClose={() => setEditing(null)} />}
        </Page>
      )}
    </FileDrop>
  );
}
