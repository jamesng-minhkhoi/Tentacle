"use client";
import { useState } from "react";
import { List, ListRow } from "@/components/shared";
import { Button, Dialog, Field, Input, Select, Stack, Textarea } from "@/components/ui";
import type { AssetKind } from "@/lib/types";
import { isKind, kindChoices, type AssetView } from "./labels";

export function QuoteDialog({ start, onSave, onClose }: { start: string; onSave: (text: string) => Promise<boolean>; onClose: () => void }) {
  const [text, setText] = useState(start);
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    if (await onSave(text)) onClose();
    else setSaving(false);
  };
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }} title="Save a quote" description="A review, a message, or something a user said."
      footer={<Button variant="primary" loading={saving} disabled={!text.trim()} onClick={save}>Save</Button>}>
      <Field label="Quote"><Textarea autoFocus rows={4} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} /></Field>
    </Dialog>
  );
}

export function EditDialog({ asset, onSave, onClose }: { asset: AssetView; onSave: (name: string, kind: AssetKind) => void; onClose: () => void }) {
  const [name, setName] = useState(asset.name);
  const [kind, setKind] = useState<AssetKind>(asset.kind);
  const choices = kindChoices.filter((k) => k.value !== "quote");
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }} title="Edit asset"
      footer={<Button variant="primary" disabled={!name.trim()} onClick={() => { onSave(name.trim(), kind); onClose(); }}>Save</Button>}>
      <Stack>
        <Field label="Name"><Input autoFocus maxLength={120} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        {asset.file && <Field label="Kind"><Select options={choices} value={kind} onValueChange={(v) => { if (isKind(v)) setKind(v); }} /></Field>}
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
