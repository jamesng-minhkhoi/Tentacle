"use client";
import { useState } from "react";
import { Button, Checkbox, Dialog, Field, Inline, Input, Select, Stack, type SelectOption } from "@/components/ui";

export type PromoDraft = { url: string; name: string; kind: string; region: string; cost: string; productIds: string[] };
const blank: PromoDraft = { url: "", name: "", kind: "directory", region: "global", cost: "unknown", productIds: [] };

export function AddPlaceDialog({ kinds, regions, costs, products, onAdd }: {
  kinds: SelectOption[]; regions: SelectOption[]; costs: SelectOption[]; products: { id: string; name: string }[];
  /** Answers with what is wrong, or null once it is added. */
  onAdd: (draft: PromoDraft) => Promise<string | null>;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(blank);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const set = (change: Partial<PromoDraft>) => { setDraft((d) => ({ ...d, ...change })); setError(undefined); };
  const save = async () => {
    if (busy) return;
    setBusy(true);
    const wrong = await onAdd(draft);
    setBusy(false);
    if (wrong) return setError(wrong);
    setDraft(blank);
    setOpen(false);
  };
  return <Dialog open={open} onOpenChange={setOpen} title="Add a place" trigger={<Button icon="plus">Add a place</Button>}
    footer={<Button variant="primary" loading={busy} disabled={!draft.url.trim()} onClick={save}>Add place</Button>}>
    <Stack gap={4}>
      <Field label="Link" error={error}><Input value={draft.url} placeholder="Paste the address" onChange={(e) => set({ url: e.target.value })} /></Field>
      <Field label="Name" hint="Left empty, the site’s address is used"><Input value={draft.name} maxLength={120} onChange={(e) => set({ name: e.target.value })} /></Field>
      <Field label="Kind"><Select value={draft.kind} options={kinds} onValueChange={(kind) => set({ kind })} /></Field>
      <Field label="Language"><Select value={draft.region} options={regions} onValueChange={(region) => set({ region })} /></Field>
      <Field label="Cost"><Select value={draft.cost} options={costs} onValueChange={(cost) => set({ cost })} /></Field>
      <Inline gap={2}>
        {products.map((p) => <Checkbox key={p.id} variant="pill" label={p.name} checked={draft.productIds.includes(p.id)}
          onCheckedChange={(on) => set({ productIds: on ? [...draft.productIds, p.id] : draft.productIds.filter((id) => id !== p.id) })} />)}
      </Inline>
    </Stack>
  </Dialog>;
}

/** What a product is, which decides where the dots go. Mount it with a key per product. */
export function FitsDialog({ product, options, chosen, onSave, onClose }: {
  product: string; options: SelectOption[]; chosen: string[]; onSave: (values: string[]) => void; onClose: () => void;
}) {
  const [values, setValues] = useState(chosen);
  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }} title={`What is ${product}?`} description="Places that suit none of these show a dot."
    footer={<Button variant="primary" disabled={!values.length} onClick={() => onSave(values)}>Save</Button>}>
    <Inline gap={2}>
      {options.map((o) => <Checkbox key={o.value} variant="pill" label={o.label} checked={values.includes(o.value)}
        onCheckedChange={(on) => setValues(on ? [...values, o.value] : values.filter((v) => v !== o.value))} />)}
    </Inline>
  </Dialog>;
}
