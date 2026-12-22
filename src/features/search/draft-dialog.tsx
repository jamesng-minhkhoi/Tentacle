"use client";
import { useState } from "react";
import { Button, Dialog, Field, Stack, Textarea } from "@/components/ui";
import type { Fix, FixDraft } from "@/lib/search";

const lines = (text: string) => Math.min(12, Math.max(2, Math.ceil(text.length / 80) + text.split("\n").length - 1));

/** Before and after. The new text can be edited, and nothing is written anywhere until a button here is pressed. */
export function DraftDialog({ fix, draft, onSkip, onCopy, onSave, onClose }: {
  fix: Fix; draft: FixDraft; onSkip: () => void; onCopy: (text: string) => void; onSave: (text: string) => void; onClose: () => void;
}) {
  const [after, setAfter] = useState(draft.after);
  const empty = !after.trim() || after.trim() === draft.before.trim();
  const limit = draft.max <= 200 ? `${after.length} of ${draft.max} characters. ` : "";
  return (
    <Dialog open size="wide" onOpenChange={(open) => { if (!open) onClose(); }} title={fix.title} description={draft.label}
      footer={<>
        <Button variant="quiet" onClick={onSkip}>Not now</Button>
        <Button variant={draft.file ? "secondary" : "primary"} disabled={empty} onClick={() => onCopy(after)}>Copy</Button>
        {draft.file && <Button variant="primary" disabled={empty} onClick={() => onSave(after)}>Save to the site&apos;s folder</Button>}
      </>}>
      <Stack gap={4}>
        {draft.before && <Field label="Now"><Textarea readOnly rows={lines(draft.before)} value={draft.before} /></Field>}
        <Field label="New" hint={`${limit}${draft.why}` || undefined}><Textarea rows={lines(draft.after)} maxLength={draft.max} value={after} onChange={(e) => setAfter(e.target.value)} /></Field>
      </Stack>
    </Dialog>
  );
}
