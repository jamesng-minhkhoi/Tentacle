"use client";
import { useState, type ReactNode } from "react";
import { Button, Checkbox, Dialog, Icon, Input, Popover } from "@/components/ui";
import { AddLine } from "./part-composer";

type Named = { id: string; name: string };
type Scope = string[] | null;

function Choices({ formats, selected, onChange, immediate }: {
  formats: Named[]; selected: string[]; onChange: (ids: string[]) => void; immediate?: boolean;
}) {
  return formats.map(f => {
    const checked = selected.includes(f.id);
    return <Checkbox key={f.id} variant="compact" label={f.name} checked={checked}
      disabled={checked ? immediate && selected.length === 1 : selected.length >= 50}
      onCheckedChange={on => onChange(on ? [...selected, f.id] : selected.filter(id => id !== f.id))} />;
  });
}

function chipLabel(scope: Scope, used: Named[], library?: boolean) {
  if (!scope) return "Any format";
  if (!used.length) return "No format";
  if (used.length > 1) return `${used.length} formats`;
  return library ? used[0].name : "This format";
}

export function ScopeChip({ scope, formats, library, onChange, locked }: {
  scope: Scope; formats: Named[]; library?: boolean; locked?: boolean; onChange?: (next: Scope) => void;
}) {
  const [open, setOpen] = useState(false);
  const used = formats.filter(f => scope?.includes(f.id));
  const tone = used.length === 1 ? "bg-info-bg text-info" : used.length > 1 ? "bg-waiting-bg text-waiting" : "bg-neutral-bg text-neutral";
  const label = locked ? "Always" : chipLabel(scope, used, library);
  const chip = (
    <span className={`inline-flex min-h-6 max-w-full items-center gap-1.25 rounded-full px-2.5 type-caption !leading-4 !font-medium ${tone}`}>
      {locked && <Icon name="lock" size="sm" />}
      <span className="min-w-0 wrap-anywhere">{label}</span>
      {library && !locked && <Icon name={onChange ? "chevron-down" : "lock"} size="sm" />}
    </span>
  );
  if (!onChange) return chip;
  return (
    <Popover compact open={open} onOpenChange={setOpen} label="Use it on"
      trigger={<button className="focus-ring max-w-full rounded-full text-left">{chip}</button>}>
      <Checkbox variant="compact" label="Any format" checked={!scope} onCheckedChange={on => { if (on) onChange(null); }} />
      <div className="my-1.5 border-t border-border" />
      <Choices immediate formats={formats} selected={used.map(f => f.id)} onChange={onChange} />
    </Popover>
  );
}

type AddProps = {
  part: "hook" | "rule"; channel: string; formats: Named[]; current?: Named; max: number;
  onSave: (text: string, scope: Scope) => Promise<boolean>; onClose: () => void;
};

export function WritingDialog({ part, channel, current, formats, max, onSave, onClose }: AddProps) {
  const [text, setText] = useState("");
  const [mode, setMode] = useState(current ? "only" : "any");
  const [selected, setSelected] = useState(current ? [current.id] : []);
  const [saving, setSaving] = useState(false);
  const scope = mode === "some" ? selected : mode === "only" && current ? [current.id] : null;
  const save = async () => {
    setSaving(true);
    if (await onSave(text, scope)) onClose();
    else setSaving(false);
  };
  const option = (value: string, label: string) => (
    <label className="flex min-h-7.5 items-center gap-2.5 type-compact !leading-[19px] wrap-anywhere">
      <input type="radio" className="size-4 shrink-0 accent-primary" name="scope" checked={mode === value} onChange={() => setMode(value)} />{label}
    </label>
  );
  return (
    <Dialog size="compact" open onOpenChange={open => { if (!open) onClose(); }} title={`New ${part}`}
      footer={<>
        <Button variant="quiet" onClick={onClose}>Cancel</Button>
        <Button variant="primary" loading={saving} disabled={!text.trim() || scope?.length === 0} onClick={save}>Add {part}</Button>
      </>}>
      <label className="flex flex-col gap-1.5 type-caption !leading-4 text-secondary [&_input]:!px-4 [&_input]:!text-[14px] [&_input]:!leading-5">
        {part === "hook" ? "First line people will read" : "What to do"}
        <Input autoFocus value={text} maxLength={max} onChange={e => setText(e.target.value)} />
      </label>
      <fieldset>
        <legend className="mb-1 type-caption !leading-4 text-secondary">Use it on</legend>
        {current && option("only", "Only " + current.name)}
        {formats.length > 0 && option("some", "Some formats")}
        {mode === "some" && <div className="mb-1 ml-6.5"><Choices formats={formats} selected={selected} onChange={setSelected} /></div>}
        {option("any", "Any format on " + channel)}
      </fieldset>
    </Dialog>
  );
}

const columns = "grid items-center gap-1 sm:grid-cols-[minmax(0,1fr)_min(16vw,190px)] sm:gap-4";

export function WritingGroup({ part, library, onAdd, children }: {
  part: "hook" | "rule"; library?: boolean; onAdd: () => void; children: ReactNode;
}) {
  const label = part === "hook" ? "Hook" : "Rule";
  if (!library && part === "hook") return <>{children}<AddLine label={label} onClick={onAdd} /></>;
  return (
    <section role={library ? "table" : undefined} aria-label={label + "s"} className={library ? "" : "mt-1.5"}>
      <div className={`flex items-center justify-between ${library ? "mb-1.5" : ""}`}>
        <h2 className={library ? "type-subheading !leading-6" : "type-body !font-medium"}>{label}s</h2>
        <AddLine label={label} onClick={onAdd} />
      </div>
      {library && <div role="row" className="sr-only">
        <span role="columnheader">What it says</span><span role="columnheader">Used by</span><span role="columnheader">Why</span>
      </div>}
      {children}
    </section>
  );
}

export function WritingRow({ text, evidence, hook, children, onEdit, onRemove, max }: {
  text: string; evidence?: string; hook?: boolean; children: ReactNode; onEdit?: (text: string) => void; onRemove?: () => void; max?: number;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  if (evidence === undefined) return (
    <div className={`flex items-center gap-2.5 ${hook ? "rounded-thumb bg-surface p-2 pl-3" : "border-t border-border py-2.5"}`}>
      <span className="min-w-0 flex-1 type-small !leading-4.5 wrap-anywhere">{text}</span>{children}
    </div>
  );
  return (
    <div role="row" className={`group relative ${columns} min-h-11 border-t border-border py-2 type-compact !leading-[19px] wrap-anywhere`}>
      <div role="cell" className="grid min-w-0">{onEdit ? <textarea rows={1} className="focus-ring w-full resize-none field-sizing-content" aria-label={text}
        value={draft ?? text} maxLength={max} onChange={e => setDraft(e.target.value)}
        onBlur={() => {
          if (draft?.trim() && draft !== text) onEdit(draft);
          setDraft(null);
        }}
        onKeyDown={e => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.blur(); } }} /> : <span>{text}</span>}</div>
      <div role="cell"><span className="type-caption text-secondary sm:hidden">Used by </span>{children}</div>
      <span role="cell" className="pr-6 type-small !leading-4.5 text-secondary sm:col-span-2 sm:pointer-fine:sr-only sm:pointer-fine:group-focus-within:not-sr-only sm:pointer-fine:group-hover:not-sr-only"><span className="sm:hidden">Why · </span>{evidence}</span>
      {onRemove && <button aria-label={`Remove ${text}`} onClick={onRemove}
        className="focus-ring absolute right-0 grid size-6 place-items-center rounded-full text-secondary pointer-fine:opacity-0 group-hover:opacity-100 focus:opacity-100">
        <Icon name="close" size="sm" />
      </button>}
    </div>
  );
}
