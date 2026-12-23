"use client";
import { useOptimistic, useState, useTransition } from "react";
import { ChartEmpty, FixRow, FixRows } from "@/components/shared";
import { Button, Link, toast } from "@/components/ui";
import type { Fix, FixDraft } from "@/lib/search";
import type { Result } from "@/lib/types";
import { finishFix, saveDraft, seeDraft, undoFix } from "./actions";
import { DraftDialog } from "./draft-dialog";

const lost = { ok: false as const, error: "Couldn't reach Tentacle. Check that it is still running." };

export function FixList({ productId, fixes, connect }: { productId: string; fixes: Fix[]; /** What is still missing, and where to add it. */ connect: { what: string; href: string } | null }) {
  const [shown, hide] = useOptimistic(fixes, (list, id: string) => list.filter((f) => f.id !== id));
  const [open, setOpen] = useState<{ fix: Fix; draft: FixDraft } | null>(null);
  const [writing, setWriting] = useState<string | null>(null);
  const [, start] = useTransition();

  const see = async (fix: Fix) => {
    setWriting(fix.id);
    const result = await seeDraft(productId, fix.id).catch(() => lost);
    setWriting(null);
    if (result.ok) setOpen({ fix, draft: result.data });
    else toast.error("The draft wasn't written", result.error);
  };
  const undo = (id: string) => start(async () => {
    const result = await undoFix(productId, id).catch(() => lost);
    if (!result.ok) toast.error("That wasn't undone", result.error);
  });
  const finish = <T,>(fix: Fix, work: () => Promise<Result<T>>, say: (data: T) => [string, string]) => {
    setOpen(null);
    start(async () => {
      hide(fix.id);
      const result = await work().catch(() => lost);
      if (!result.ok) return void toast.error("Nothing was changed", result.error);
      const [title, description] = say(result.data);
      toast.undo({ title, description, onUndo: () => undo(fix.id) });
    });
  };
  const copy = async (fix: Fix, text: string) => {
    try { await navigator.clipboard.writeText(text); } catch { return void toast.error("It wasn't copied", "Select the text and copy it yourself."); }
    finish(fix, () => finishFix(productId, fix.id), () => ["Copied", fix.kind === "keywords" ? "Paste it into App Store Connect" : "Paste it where this page is edited"]);
  };

  return (
    <>
      {shown.length > 0 && (
        <FixRows>
          {shown.map((fix) => (
            <FixRow key={fix.id} title={fix.title} reason={fix.reason}
              action={fix.kind !== "site-down" && <Button size="sm" loading={writing === fix.id} disabled={writing !== null} onClick={() => see(fix)}>See draft</Button>} />
          ))}
        </FixRows>
      )}
      {connect && <ChartEmpty><Link href={connect.href}>{`Connect ${connect.what}`}</Link> to find what to improve in searches and keywords.</ChartEmpty>}
      {!connect && !shown.length && <ChartEmpty>Nothing to fix right now.</ChartEmpty>}
      {open && (
        <DraftDialog key={open.fix.id} fix={open.fix} draft={open.draft} onClose={() => setOpen(null)}
          onSkip={() => finish(open.fix, () => finishFix(productId, open.fix.id), () => ["Set aside", "It may come back in a month"])}
          onCopy={(text) => void copy(open.fix, text)}
          onSave={(text) => finish(open.fix, () => saveDraft(productId, open.fix.id, text), ({ folder }) => [`Saved in ${folder}`, "Not live yet. Deploy the site when you're ready"])} />
      )}
    </>
  );
}
