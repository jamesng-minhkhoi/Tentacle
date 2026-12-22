"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FormStack } from "@/components/shared";
import { Button, Dialog, Field, IconButton, Input, Menu, toast } from "@/components/ui";
import { setProductName, setRemoved } from "./actions";

function RenameForm({ id, name, onDone }: { id: string; name: string; onDone: () => void }) {
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const save = () => start(async () => {
    if (value.trim() === name) return onDone();
    const result = await setProductName(id, value);
    if (!result.ok) return setError(result.error);
    onDone();
    const { before } = result.data;
    toast.undo({ title: `Renamed to ${value.trim()}`, onUndo: () => void setProductName(id, before).then((r) => { if (!r.ok) toast.error(r.error); }) });
  });
  return (
    <FormStack onSubmit={save} actions={<Button type="submit" variant="primary" loading={pending}>Rename</Button>}>
      <Field label="Name" error={error}><Input autoFocus value={value} maxLength={60} onChange={(e) => { setValue(e.target.value); setError(undefined); }} /></Field>
    </FormStack>
  );
}

export function ProductMenu({ id, name, slug, queued }: { id: string; name: string; slug: string; queued: number }) {
  const router = useRouter();
  const [renaming, setRenaming] = useState(false);
  const [removing, start] = useTransition();
  const putBack = async () => {
    const result = await setRemoved(id, false);
    if (result.ok) router.push(`/p/${slug}`);
    else toast.error(result.error);
  };
  // Leave first: this page stops existing the moment the product is removed.
  const remove = () => start(async () => {
    router.push("/");
    const result = await setRemoved(id, true);
    if (!result.ok) return toast.error(result.error);
    toast.undo({ title: `${name} removed`, description: queued ? "Posts already in Buffer still go out" : "Its folder is untouched", onUndo: () => void putBack() });
  });
  return (
    <>
      <Menu trigger={<IconButton icon="more" label="Product actions" loading={removing} />} items={[
        { label: "Rename", icon: "pencil", onSelect: () => setRenaming(true) },
        { label: "Remove", icon: "trash", danger: true, onSelect: remove },
      ]} />
      <Dialog open={renaming} onOpenChange={setRenaming} title="Rename product">
        <RenameForm id={id} name={name} onDone={() => setRenaming(false)} />
      </Dialog>
    </>
  );
}
