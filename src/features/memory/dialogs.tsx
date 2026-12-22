"use client";
import { useState } from "react";
import { Button, Dialog, Field, Textarea } from "@/components/ui";
import type { MemoryItem, MemoryPart } from "@/lib/types";
import { parts } from "./parts";

export function AddDialog({ part, onAdd, onClose }: { part: MemoryPart; onAdd: (part: MemoryPart, text: string) => Promise<boolean>; onClose: () => void }) {
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const { add, hint, max } = parts[part];
  const save = async () => {
    setSaving(true);
    if (await onAdd(part, text)) onClose();
    else setSaving(false);
  };
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }} title={add}
      footer={<Button variant="primary" loading={saving} disabled={!text.trim()} onClick={save}>Add</Button>}>
      <Field label={hint}><Textarea autoFocus rows={max > 300 ? 6 : 3} maxLength={max} value={text} onChange={(e) => setText(e.target.value)} /></Field>
    </Dialog>
  );
}

export function PostDialog({ item, onSave, onRemove, onClose }: { item: MemoryItem; onSave: (text: string) => void; onRemove: () => void; onClose: () => void }) {
  const [text, setText] = useState(item.text);
  const changed = text.trim() !== item.text && text.trim().length > 0;
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }} title={item.part === "pick" ? "You pick these" : "You pass on these"}
      footer={<>
        <Button variant="quiet" onClick={() => { onRemove(); onClose(); }}>Remove</Button>
        <Button variant="primary" disabled={!changed} onClick={() => { onSave(text.trim()); onClose(); }}>Save</Button>
      </>}>
      <Field label="Post" hint={item.evidence}><Textarea rows={8} maxLength={parts[item.part].max} value={text} onChange={(e) => setText(e.target.value)} /></Field>
    </Dialog>
  );
}
