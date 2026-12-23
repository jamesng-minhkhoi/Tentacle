"use client";
import { useState, useTransition } from "react";
import { Field, Input } from "@/components/ui";

/** Saves when you leave it or press Enter. `onSave` answers with what is wrong, or null once it is saved. */
export function AutoSaveField({ label, hint, value, placeholder, maxLength, onSave }: {
  label: string; hint?: string; value: string; placeholder?: string; maxLength?: number; onSave: (value: string) => Promise<string | null>;
}) {
  const [typed, setTyped] = useState(value);
  const [known, setKnown] = useState(value);
  const [error, setError] = useState<string>();
  const [saving, start] = useTransition();
  // Saved elsewhere, or put back with Undo.
  if (known !== value) { setKnown(value); setTyped(value); setError(undefined); }
  const save = () => {
    if (saving || typed.trim() === value) return;
    start(async () => setError(await onSave(typed) ?? undefined));
  };
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); save(); }}>
      <Field label={label} hint={hint} error={error}>
        <Input value={typed} readOnly={saving} placeholder={placeholder} maxLength={maxLength} autoComplete="off" onBlur={save} onChange={(e) => { setTyped(e.target.value); setError(undefined); }} />
      </Field>
    </form>
  );
}
