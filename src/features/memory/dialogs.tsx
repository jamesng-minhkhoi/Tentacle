"use client";
import { useState } from "react";
import { Button, Checkbox, Dialog, Field, Inline, Input, Stack, Text, Textarea } from "@/components/ui";
import { channelLabels, channelNames, type ChannelName } from "@/lib/channels";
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

/** Add a hook or a rule, ticking which channels it belongs on. */
export function AddWritingDialog({ part, channel, onAdd, onClose }: {
  part: "hook" | "rule"; channel: ChannelName; onAdd: (part: "hook" | "rule", text: string, channels: ChannelName[]) => Promise<boolean>; onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [selected, setSelected] = useState<ChannelName[]>([channel]);
  const [saving, setSaving] = useState(false);
  const { add, placeholder, max } = parts[part];

  const toggle = (name: ChannelName, checked: boolean) =>
    setSelected((list) => (checked ? [...list.filter((c) => c !== name), name] : list.filter((c) => c !== name)));

  const save = async () => {
    setSaving(true);
    if (await onAdd(part, text, selected)) onClose();
    else setSaving(false);
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }} title={add}
      footer={<>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" loading={saving} disabled={!text.trim() || selected.length === 0} onClick={save}>{add}</Button>
      </>}>
      <Stack gap={5}>
        <Textarea autoFocus rows={4} maxLength={max} placeholder={placeholder} aria-label={add} value={text} onChange={(e) => setText(e.target.value)} />
        <Stack gap={2}>
          <Text variant="small" tone="secondary">Use it on</Text>
          <Inline gap={2}>
            {channelNames.map((name) => (
              <Checkbox key={name} variant="pill" label={channelLabels[name]} checked={selected.includes(name)}
                onCheckedChange={(checked) => toggle(name, checked)} />
            ))}
          </Inline>
        </Stack>
      </Stack>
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
