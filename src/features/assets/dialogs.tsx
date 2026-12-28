"use client";
import { useState } from "react";
import { List, ListRow } from "@/components/shared";
import { Button, Dialog, Field, Input, Select, Stack } from "@/components/ui";
import type { Asset, AssetKind } from "@/lib/types";
import { isKind, kindChoices } from "./labels";

export function EditDialog({ asset, onSave, onClose }: { asset: Pick<Asset, "id" | "name" | "kind" | "file">; onSave: (name: string, kind: AssetKind) => void; onClose: () => void }) {
  const [name, setName] = useState(asset.name);
  const [kind, setKind] = useState<AssetKind>(asset.kind);
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }} title="Edit asset"
      footer={<Button variant="primary" disabled={!name.trim()} onClick={() => { onSave(name.trim(), kind); onClose(); }}>Save</Button>}>
      <Stack>
        <Field label="Name"><Input autoFocus maxLength={120} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        {asset.file && <Field label="Kind"><Select options={kindChoices} value={kind} onValueChange={(v) => { if (isKind(v)) setKind(v); }} /></Field>}
      </Stack>
    </Dialog>
  );
}

export function FolderDialog({ images, onAdd, onClose }: { images: string[]; onAdd: (path: string) => Promise<void>; onClose: () => void }) {
  const [adding, setAdding] = useState<string | null>(null);
  const add = async (path: string) => {
    setAdding(path);
    await onAdd(path);
    setAdding(null);
  };
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }} title="From your folder" description="Logos and icons found in this product's folder. Adding one makes a copy.">
      <List empty="All added.">
        {images.map((path) => (
          <ListRow key={path} title={path.split("/").pop() ?? path} meta={path}
            actions={<Button loading={adding === path} disabled={adding !== null} onClick={() => add(path)}>Add</Button>} />
        ))}
      </List>
    </Dialog>
  );
}
