"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FormStack, SidebarButton } from "@/components/shared";
import { Button, Dialog, Field, Input, toast } from "@/components/ui";
import type { FolderFacts } from "@/server/products";
import { createProduct, readFolder, setRemoved } from "./actions";

function FolderStep({ onFound }: { onFound: (facts: FolderFacts) => void }) {
  const [path, setPath] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const look = () => start(async () => {
    const result = await readFolder(path);
    if (result.ok) onFound(result.data);
    else setError(result.error);
  });
  return (
    <FormStack onSubmit={look} actions={<Button type="submit" variant="primary" loading={pending}>Continue</Button>}>
      <Field label="Folder" error={error} hint="In Finder, right-click the folder, hold Option and choose Copy as Pathname. Tentacle only reads it.">
        <Input autoFocus value={path} disabled={pending} placeholder="~/Documents/my-product" autoComplete="off" onChange={(e) => { setPath(e.target.value); setError(undefined); }} />
      </Field>
    </FormStack>
  );
}

function DetailsStep({ facts, onBack, onAdded }: { facts: FolderFacts; onBack: () => void; onAdded: (product: { id: string; slug: string; name: string }) => void }) {
  const [form, setForm] = useState(facts);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const edit = (change: Partial<FolderFacts>) => { setForm({ ...form, ...change }); setError(undefined); };
  const add = () => start(async () => {
    const result = await createProduct(form);
    if (result.ok) onAdded(result.data);
    else setError(result.error);
  });
  return (
    <FormStack onSubmit={add} actions={<><Button disabled={pending} onClick={onBack}>Back</Button><Button type="submit" variant="primary" loading={pending}>Add product</Button></>}>
      <Field label="Name" error={error} hint={facts.folderPath}><Input autoFocus value={form.name} maxLength={60} onChange={(e) => edit({ name: e.target.value })} /></Field>
      <Field label="Site (optional)"><Input value={form.siteUrl} placeholder="https://" onChange={(e) => edit({ siteUrl: e.target.value })} /></Field>
      <Field label="Repo (optional)"><Input value={form.repoUrl} placeholder="https://" onChange={(e) => edit({ repoUrl: e.target.value })} /></Field>
    </FormStack>
  );
}

/** Two steps: point at a folder, then check what Tentacle found in it. */
export function NewProduct({ look = "sidebar" }: { look?: "sidebar" | "primary" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [facts, setFacts] = useState<FolderFacts | null>(null);
  const start = () => { setFacts(null); setOpen(true); };
  const added = ({ id, slug, name }: { id: string; slug: string; name: string }) => {
    setOpen(false);
    router.push(`/p/${slug}`);
    toast.undo({ title: `${name} added`, onUndo: () => { router.push("/"); void setRemoved(id, true).then((r) => { if (!r.ok) toast.error(r.error); }); } });
  };
  return (
    <>
      {look === "primary" ? <Button variant="primary" icon="plus" onClick={start}>New product</Button> : <SidebarButton icon="plus" onClick={start}>New product</SidebarButton>}
      <Dialog open={open} onOpenChange={setOpen} title="New product" description={facts ? "Check what Tentacle found." : "Which folder does it live in?"}>
        {facts ? <DetailsStep facts={facts} onBack={() => setFacts(null)} onAdded={added} /> : <FolderStep onFound={setFacts} />}
      </Dialog>
    </>
  );
}
