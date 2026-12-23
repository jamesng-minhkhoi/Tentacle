"use client";
import { useState } from "react";
import { Button, Field, Input, Notice, Text } from "@/components/ui";

export type KeyField = { name: string; label: string; hint?: string; /** Hidden while typing, like a password. */ secret?: boolean; optional?: boolean };
const hidden = "••••••••••••••••";

/** For a connection that needs more than one value. Forgets everything once saved. */
export function KeysForm({ fields, action, stored, saving, error, onSave }: {
  fields: KeyField[]; /** What the button says, when it does more than connect. */ action?: string; stored: boolean; saving: boolean; error: string | null; onSave: (values: Record<string, string>) => Promise<boolean>;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const missing = fields.some((f) => !f.optional && !values[f.name]?.trim());
  const submit = async () => {
    if (missing) return;
    if (await onSave(Object.fromEntries(fields.map((f) => [f.name, values[f.name] ?? ""])))) setValues({});
  };
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((f) => (
          <div key={f.name} className={f.secret ? "sm:col-span-2" : undefined}>
            <Field label={f.optional ? `${f.label} (optional)` : f.label} hint={f.hint}>
              <Input type={f.secret ? "password" : "text"} autoComplete="off" disabled={saving} placeholder={stored ? hidden : undefined} value={values[f.name] ?? ""}
                onChange={(e) => setValues((all) => ({ ...all, [f.name]: e.target.value }))} />
            </Field>
          </div>
        ))}
      </div>
      <Notice open={Boolean(error)}><div role="alert"><Text variant="small" tone="danger">{error ?? ""}</Text></div></Notice>
      <div className="flex justify-end"><Button type="submit" variant={stored ? "secondary" : "primary"} loading={saving} disabled={missing}>{action ?? (stored ? "Replace" : "Connect")}</Button></div>
    </form>
  );
}
