"use client";
import { useRef, useState } from "react";
import { Button, Input, Notice, Text } from "@/components/ui";

const hidden = "••••••••••••••••";

/** Takes a secret and forgets it once saved. `stored` only means one exists; its value never reaches this page. */
export function KeyForm({ label, placeholder = "Paste your key", stored, saving, error, onSave }: {
  label: string; placeholder?: string; stored: boolean; saving: boolean; error: string | null;
  /** Resolves true when the key was accepted. */
  onSave: (key: string) => Promise<boolean>;
}) {
  const [key, setKey] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const submit = async () => {
    if (!key.trim()) return input.current?.focus();
    if (await onSave(key)) setKey("");
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <div className="grid grid-cols-[1fr_auto] gap-x-2 gap-y-4">
      <label className="contents">
        <span className="col-span-2 type-label !leading-4 text-primary">{label}</span>
        <Input ref={input} type="password" autoComplete="off" value={key} disabled={saving} placeholder={stored ? hidden : placeholder} onChange={(e) => setKey(e.target.value)} />
      </label>
      <Button type="submit" variant={stored ? "secondary" : "primary"} loading={saving}>{stored ? "Replace" : "Connect"}</Button>
      </div>
      <Notice open={Boolean(error)}><div role="alert" className="pt-4"><Text variant="small" tone="danger">{error ?? ""}</Text></div></Notice>
    </form>
  );
}
