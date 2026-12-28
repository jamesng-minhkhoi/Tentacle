"use client";
import { useState } from "react";
import { Button, Dialog, Field, Input, Textarea } from "@/components/ui";
import type { MemoryPart } from "@/lib/types";
import { parts } from "./parts";

export function AddDialog({ part, onAdd, onClose }: { part: MemoryPart; onAdd: (part: MemoryPart, text: string) => Promise<boolean>; onClose: () => void }) {
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const { add, hint, placeholder, max } = parts[part];
  const save = async () => {
    setSaving(true);
    if (await onAdd(part, text)) onClose();
    else setSaving(false);
  };
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }} title={add}
      footer={<Button variant="primary" loading={saving} disabled={!text.trim()} onClick={save}>Add</Button>}>
      <Field label={hint}><Textarea autoFocus rows={max > 300 ? 6 : 3} maxLength={max} placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)} /></Field>
    </Dialog>
  );
}

export function AddPlaceDialog({ onAdd, onClose }: { onAdd: (text: string) => Promise<boolean>; onClose: () => void }) {
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    if (await onAdd(text)) onClose();
    else setSaving(false);
  };
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }} title="Add a subreddit"
      footer={<>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" loading={saving} disabled={!text.trim()} onClick={save}>Add</Button>
      </>}>
      <Field label="Subreddit"><Input autoFocus maxLength={parts.place.max} placeholder={parts.place.placeholder} value={text} onChange={(e) => setText(e.target.value)} /></Field>
    </Dialog>
  );
}

export function QuoteDialog({ onSave, onClose }: { onSave: (text: string) => Promise<boolean>; onClose: () => void }) {
  const [text, setText] = useState("");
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
