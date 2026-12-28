"use client";
import { useRef, useState, type ReactNode } from "react";
import { Button, Icon, IconButton, Menu, Popover, mediaUrl, type MenuItem } from "@/components/ui";
import { noWordsLanguage } from "@/lib/asset-versions";
import { languageName } from "@/lib/languages";
import type { Asset } from "@/lib/types";
import { LanguagePicker } from "./language-picker";

export type VersionSlot = { key: string; language: string | null; label: string; asset: Asset | null };

/** The versions this picture has, then an empty slot for each product language still missing. */
export function buildVersionSlots(versions: Asset[], productLanguages: string[]): VersionSlot[] {
  const slots: VersionSlot[] = [];
  const used = new Set<string>();
  for (const code of productLanguages) {
    const match = versions.find((v) => v.language === code);
    if (match) used.add(match.id);
    slots.push({ key: code, language: code, label: languageName(code), asset: match ?? null });
  }
  for (const v of versions) {
    if (used.has(v.id)) continue;
    const label = v.language === noWordsLanguage ? "No words" : v.language ? languageName(v.language) : "Not known";
    slots.push({ key: v.id, language: v.language ?? null, label, asset: v });
  }
  return slots.sort((a, b) => Number(!a.asset) - Number(!b.asset));
}

/** Side-by-side grid when an asset's version panel is open. */
export function AssetSplitLayout({ panel, children }: { panel?: ReactNode; children: ReactNode }) {
  if (!panel) return <>{children}</>;
  return (
    <div className="grid grid-cols-1 items-start gap-6 min-[960px]:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 lg:pr-8">{children}</div>
      <div className="min-w-0 min-[960px]:sticky min-[960px]:top-6">{panel}</div>
    </div>
  );
}

function FilledSlot({ slot, productLanguages, productName, busy, onRelabel, onRemove }: {
  slot: VersionSlot; productLanguages: string[]; productName?: string; busy?: boolean;
  onRelabel: (asset: Asset, language: string | null) => void; onRemove: (asset: Asset) => void;
}) {
  const [open, setOpen] = useState(false);
  const asset = slot.asset!;
  const unknown = !asset.language;
  const label = asset.language === noWordsLanguage ? "No words" : asset.language ? languageName(asset.language) : "Not known";
  return (
    <div className="flex min-w-0 flex-col items-center gap-2">
      <Popover open={open} onOpenChange={setOpen} label="Version options" size="panel" align="center" sideOffset={6}
        trigger={
          <button type="button" disabled={busy} aria-label={`${slot.label} version. Click to change language or remove.`}
            className="focus-ring relative h-40 w-full overflow-hidden rounded-sm bg-canvas shadow-[var(--shadow-hairline)]">
            {asset.file && asset.mime?.startsWith("video/") ? (
              <video src={mediaUrl(asset.file)} muted playsInline preload="metadata" className="size-full object-cover" />
            ) : asset.file ? (
              // Local files from /media: next/image would only re-encode what is already on disk.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={mediaUrl(asset.file)} alt={`${asset.name} (${label})`} loading="lazy" className="size-full object-cover object-top" />
            ) : null}
          </button>
        }>
        <div className="type-caption text-secondary">Language in this picture</div>
        <LanguagePicker value={asset.language ?? ""} allowNone productLanguages={productLanguages} productName={productName}
          ariaLabel="Change picture language" onChange={(code) => { onRelabel(asset, code); setOpen(false); }} />
        <Button variant="danger" size="sm" icon="trash" onClick={() => { onRemove(asset); setOpen(false); }}>Remove version</Button>
      </Popover>
      <span className={`max-w-full truncate type-caption ${unknown ? "rounded-full bg-waiting-bg px-2 py-0.5 font-medium text-waiting" : "text-primary"}`}>
        {unknown ? "Not known" : label}
      </span>
    </div>
  );
}

function EmptySlot({ slot, busy, onAddForLanguage }: { slot: VersionSlot; busy?: boolean; onAddForLanguage: (language: string, file: File) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="flex min-w-0 flex-col items-center gap-2">
      <input ref={inputRef} type="file" hidden accept="image/png,image/jpeg,image/webp" aria-label={`Add ${slot.label} screenshot`}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file && slot.language) onAddForLanguage(slot.language, file);
        }} />
      <button type="button" disabled={busy} onClick={() => inputRef.current?.click()} aria-label={`Add ${slot.label} version`}
        className="focus-ring flex h-40 w-full items-center justify-center rounded-sm border-[1.5px] border-dashed border-dashed-strong text-secondary hover:bg-canvas hover:text-primary disabled:opacity-40">
        <Icon name="plus" size="lg" />
      </button>
      <span className="max-w-full truncate type-caption text-secondary">{slot.label}</span>
    </div>
  );
}

export type AssetVersionPanelProps = {
  root: Asset;
  versions: Asset[];
  productLanguages: string[];
  productName?: string;
  postHref: string;
  uploading: number;
  uncertainNote?: string | null;
  onClose: () => void;
  onAddFiles: (files: File[]) => void;
  onAddForLanguage: (language: string, file: File) => void;
  onRelabel: (asset: Asset, language: string | null) => void;
  onRemoveVersion: (asset: Asset) => void;
  menu: MenuItem[];
};

/** Side panel showing one slot per language for a picture asset. */
export function AssetVersionPanel(props: AssetVersionPanelProps) {
  const { root, versions, productLanguages, productName, postHref, uploading, uncertainNote, onClose, onAddFiles, onAddForLanguage, onRelabel, onRemoveVersion, menu } = props;
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const slots = buildVersionSlots(versions, productLanguages);
  const busy = uploading > 0;
  return (
    <aside aria-label={`${root.name} versions`}
      onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); e.stopPropagation(); setDragOver(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragOver(false); }}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault(); e.stopPropagation(); setDragOver(false);
        const files = [...e.dataTransfer.files];
        if (files.length) onAddFiles(files);
      }}
      className={`flex flex-col gap-5 rounded-lg p-6 ${dragOver ? "bg-muted ring-2 ring-dashed-strong" : "bg-surface"}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="truncate type-subheading text-primary">{root.name}</h2>
          <p className="type-small text-secondary">One picture, a version for each language</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Menu trigger={<IconButton icon="more" label={`More options for ${root.name}`} variant="quiet" />} items={menu} />
          <IconButton icon="close" label="Close panel" variant="quiet" onClick={onClose} />
        </div>
      </div>
      {uncertainNote && (
        <div role="status" className="rounded-tile bg-waiting-bg px-3 py-2 type-small text-waiting">{uncertainNote}</div>
      )}
      <div className="grid grid-cols-3 gap-x-3 gap-y-5">
        {slots.map((slot) => slot.asset ? (
          <FilledSlot key={slot.key} slot={slot} productLanguages={productLanguages} productName={productName} busy={busy}
            onRelabel={onRelabel} onRemove={onRemoveVersion} />
        ) : (
          <EmptySlot key={slot.key} slot={slot} busy={busy} onAddForLanguage={onAddForLanguage} />
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <input ref={inputRef} type="file" multiple hidden accept="image/png,image/jpeg,image/webp" aria-label="Add screenshots"
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = "";
            if (files.length) onAddFiles(files);
          }} />
        <Button size="sm" loading={busy} onClick={() => inputRef.current?.click()}>{busy ? `Adding ${uploading}` : "Add screenshots"}</Button>
        <p className="min-w-0 flex-1 type-caption !leading-4 text-secondary">Drop them all at once. Tentacle sorts them by the words it reads.</p>
      </div>
      <div>
        <Button href={postHref} variant="quiet" icon="posts" size="sm">Make a post from it</Button>
      </div>
    </aside>
  );
}
