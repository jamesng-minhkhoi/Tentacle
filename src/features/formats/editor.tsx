"use client";
import { useRef, useState, type ReactNode } from "react";
import { AddLine, EditablePart, ExamplePreview, PartComposer } from "@/components/shared";
import { toast } from "@/components/ui";
import { ordered, partsFor, places, postAnchor, reinsert, togglePost, type PostAnchor } from "@/lib/composer";
import { evidenceFor } from "@/lib/format-evidence";
import type { Format, FormatPart, MediaItem } from "@/lib/types";
import { editFormat, restorePart } from "./actions";

type Removal = { part: FormatPart; index: number; anchor?: PostAnchor };
type Draft = { name: string; parts: FormatPart[] };
type Props = {
  format: Format & { image: MediaItem | null }; product: string; icon: string | null;
  hooks: ReactNode; rules: ReactNode; onRemove: () => void;
};

function useEditor(format: Format) {
  const [draft, setDraft] = useState<Draft>(() => ({ name: format.name, parts: partsFor(format) }));
  const [status, setStatus] = useState("Saved");
  const revision = useRef(0);
  const update = (next: Draft) => {
    revision.current++;
    setStatus("Unsaved");
    setDraft(next);
  };
  const save = async (next: Draft, removed?: Removal) => {
    const version = revision.current;
    setStatus("Saving…");
    const result = await editFormat(format.id, next.name, next.parts).catch(() => null);
    if (!result?.ok && removed) {
      setDraft(before => {
        return { ...before, parts: reinsert(format.channel, before.parts, removed.part, removed.index, removed.anchor) };
      });
      setStatus("Not saved");
      toast.error("Couldn’t remove part", result?.error);
      return;
    }
    if (!result?.ok) {
      if (version === revision.current) setStatus("Not saved");
      toast.undo({ title: "Couldn’t save format", description: result?.error, actionLabel: "Retry",
        onUndo: () => { if (version === revision.current) void save(next, removed); } });
      return;
    }
    if (version === revision.current) setStatus("Saved");
    if (removed) toast.undo({ title: "Removed part", onUndo: async () => {
      const restored = await restorePart(format.id, removed.part, removed.index, removed.anchor).catch(() => null);
      if (!restored?.ok) return toast.error("Couldn’t restore part", restored?.error);
      setDraft(before => {
        if (before.parts.some(p => p.id === removed.part.id)) return before;
        return { ...before, parts: reinsert(format.channel, before.parts, removed.part, removed.index, removed.anchor) };
      });
    } });
  };
  const changeParts = (parts: FormatPart[], commit = true, removed?: Removal) => {
    const next = { ...draft, parts: ordered(format.channel, parts) };
    update(next);
    if (commit) void save(next, removed);
  };
  const move = (from: number, to: number) => {
    const parts = [...draft.parts];
    parts.splice(to, 0, ...parts.splice(from, 1));
    changeParts(parts);
  };
  const add = () => {
    const choices = places(format.channel);
    const place = choices?.find(value => !draft.parts.some(p => p.place === value)) ?? choices?.at(-1) ?? "Part";
    changeParts([...draft.parts, { id: crypto.randomUUID(), place, label: "New part", hint: "", example: "" }]);
  };
  return { draft, update, status, changeParts, move, add, commit: () => {
    if (status === "Unsaved" || status === "Not saved") void save(draft);
  } };
}

export function Editor({ format, product, icon, hooks, rules, onRemove }: Props) {
  const { draft, update, status, changeParts, move, add, commit } = useEditor(format);
  const { parts, name } = draft;
  const evidence = evidenceFor(format, "");
  const reason = evidence.numbers ?? (evidence.reason === "Not studied" ? "Not studied. Nothing here claims to work yet." : evidence.reason);
  return <>
    <PartComposer name={name} status={status} reason={reason} onName={value => update({ ...draft, name: value })} onSave={commit} onRemove={onRemove}>
      {parts.map((part, i) => (
        <EditablePart key={part.id} part={part} index={i} count={parts.length} places={places(format.channel)}
          samePost={parts[i - 1]?.place === part.place} onTogglePost={() => changeParts(togglePost(parts, i))}
          onSave={commit} onMove={move} onRemove={() => changeParts(parts.filter(p => p !== part), true, { part, index: i, anchor: postAnchor(parts, i) })}
          onChange={(patch, save = false) => changeParts(parts.map(p => p === part ? { ...p, ...patch } : p), save)}>
          {((i === 0 && part.place === "Part 1") || part.place === "Title") && hooks}
        </EditablePart>
      ))}
      {parts.length < 8 && <AddLine label="Add a part" onClick={add} />}
      {rules}
    </PartComposer>
    <ExamplePreview channel={format.channel} parts={parts} product={product} icon={icon} image={format.image} />
  </>;
}
