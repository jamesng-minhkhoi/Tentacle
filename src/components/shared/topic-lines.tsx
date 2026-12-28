"use client";
import { useEffect, useRef, useState } from "react";
import { Button, Icon, Link, Menu, type MenuItem } from "@/components/ui";
import { builtIns, type Line, type Topic } from "@/lib/topics";
import { pill, topicIcon } from "./topic-board";

type Operations = {
  topics: Topic[]; onEdit: (line: Line, topic: string, text: string) => Promise<boolean>;
  onRemove: (line: Line) => void; onWrite: (line: Line) => void; href: (line: Line) => string;
};
type Props = Operations & {
  current: Topic; lines: Line[]; search: string; focus: number; onBack: () => void; onDelete: () => void;
  onAdd: (text: string) => Promise<boolean>; onFind: () => void; finding: boolean;
  releases: { id: string; name: string }[]; suggestions: string[]; onDecide: (id: string, add: boolean, release: boolean) => Promise<boolean>;
};
const iconButton = "focus-ring grid size-8 shrink-0 place-items-center rounded-full text-secondary hover:bg-muted";

function Edit({ line, topics, onEdit, close }: Operations & { line: Line; close: () => void }) {
  const [text, setText] = useState(line.text);
  const [target, setTarget] = useState(line.topic);
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    if (await onEdit(line, target, text)) close();
    else setSaving(false);
  };
  return <div className="flex flex-col gap-2.5 rounded-tile bg-surface px-3.5 py-3">
    <textarea aria-label="Edit line" rows={1} autoFocus className="focus-ring field-sizing-content min-w-0 resize-none rounded-thumb bg-canvas px-3.5 py-3 type-compact !leading-5"
      value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === "Escape") close(); }} />
    <div className="flex flex-wrap items-center gap-2 type-label">
      <Menu trigger={<button className="focus-ring mr-auto flex items-center gap-2 text-secondary">Move to: {topics.find(t => t.id === target)?.name}<Icon name="chevron-down" size="sm" /></button>}
        items={topics.map(t => ({ label: t.name, onSelect: () => setTarget(t.id) }))} />
      <button className="focus-ring h-8 px-3" onClick={close}>Cancel</button>
      <button className="focus-ring h-8 rounded-full bg-primary px-3 text-canvas disabled:opacity-50" disabled={saving || !text.trim()} onClick={save}>Save</button>
    </div>
  </div>;
}

function Row(props: Operations & { line: Line; searching: boolean }) {
  const { topics, line, onRemove, onWrite, onEdit, href, searching } = props;
  const [editing, setEditing] = useState(false);
  const edit = () => setEditing(true);
  const remove = () => onRemove(line);
  if (editing) return <Edit {...props} close={() => setEditing(false)} />;
  const moves = topics.filter(t => t.id !== line.topic).map(t => ({ label: t.name, onSelect: () => void onEdit(line, t.id, line.text) }));
  const actions: MenuItem[] = [
    { label: "Write a post", icon: "posts", onSelect: () => onWrite(line) },
    { label: "Edit", icon: "pencil", onSelect: edit },
    ...moves.map(m => ({ ...m, label: "Move to " + m.label })),
    { label: "Remove", danger: true, icon: "trash", onSelect: remove },
  ];
  return <div className="group flex min-h-14 items-center gap-2.5 px-3.5 py-2 first:rounded-t-tile last:rounded-b-tile hover:bg-surface focus-within:bg-surface max-sm:min-h-16">
    <div className="min-w-0 flex-1 type-compact !leading-[19px] wrap-anywhere">
      {searching && <div className="type-caption text-secondary">{topics.find(t => t.id === line.topic)?.name}</div>}
      {line.text}
    </div>
    <div className="flex items-center gap-2.5 max-[1280px]:hidden pointer-coarse:hidden absolute pointer-events-none opacity-0 group-hover:static group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:static group-focus-within:pointer-events-auto group-focus-within:opacity-100">
      <Link unstyled className={pill} href={href(line)}>Write a post</Link>
      <button className={iconButton} aria-label="Edit" onClick={edit}><Icon name="pencil" /></button>
      <Menu trigger={<button className={iconButton} aria-label="Move to"><Icon name="move" /></button>} items={moves} />
      <button className={iconButton} aria-label="Remove" onClick={remove}><Icon name="trash" /></button>
    </div>
    <div className="min-[1280px]:pointer-fine:hidden">
      <Menu trigger={<button className={iconButton} aria-label="Line actions"><Icon name="more" /></button>} items={actions} />
    </div>
  </div>;
}

function Add({ current, focus, onAdd }: Pick<Props, "current" | "focus" | "onAdd">) {
  const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (focus) input.current?.focus(); }, [focus]);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async (text: string) => {
    if (busy || !text.trim()) return;
    setBusy(true);
    setValue(text);
    if (await onAdd(text)) setValue("");
    setBusy(false);
  };
  return <div>
    <div className="flex min-h-12 items-center gap-3 rounded-md px-3.5 text-secondary shadow-[var(--shadow-hairline)] focus-within:ring-2 focus-within:ring-focus">
      <Icon name="plus" />
      <textarea aria-label={current.prompt} ref={input} rows={1} readOnly={busy} className="field-sizing-content min-w-0 flex-1 resize-none py-3 type-compact !leading-5 text-primary outline-none"
        value={value} onChange={e => setValue(e.target.value)} placeholder={current.prompt}
        onPaste={e => {
          const pasted = e.clipboardData.getData("text");
          if (!busy && /[\r\n]/.test(pasted)) {
            e.preventDefault();
            void save(value.slice(0, e.currentTarget.selectionStart) + pasted + value.slice(e.currentTarget.selectionEnd));
          }
        }}
        onKeyDown={e => { if (e.key === "Enter" && !e.nativeEvent.isComposing) { e.preventDefault(); void save(value); } }} />
      <button className={iconButton} disabled={busy || !value.trim()} aria-label="Add line" onClick={() => void save(value)}><Icon name="enter" /></button>
    </div>
    <div className="mt-1.5 px-0.5 type-caption !leading-4 text-secondary">Enter adds it.<span className="max-sm:hidden"> Paste several lines to add each one.</span></div>
  </div>;
}

function Offer({ id, name, release, onDecide }: Pick<Props, "onDecide"> & { id: string; name: string; release: boolean }) {
  const [busy, setBusy] = useState(false);
  const decide = async (add: boolean) => {
    setBusy(true);
    await onDecide(id, add, release);
    setBusy(false);
  };
  return <div className="flex items-center gap-2 rounded-md border border-dashed border-dashed-button px-3.5 py-3">
    <div className="min-w-0 flex-1 type-compact !leading-[19px] wrap-anywhere">{name}
      <div className="type-caption !leading-4 text-secondary">{release ? "Release, from Development" : "From the product folder"}</div>
    </div>
    <button className={pill} disabled={busy} onClick={() => decide(true)}>Add</button>
    <button className="focus-ring h-8 px-2 type-label text-secondary" disabled={busy} onClick={() => decide(false)}>Skip</button>
  </div>;
}

function Empty({ current, finding, onFind }: Pick<Props, "current" | "finding" | "onFind">) {
  return <div className="flex flex-col items-center gap-2.5 rounded-card border border-dashed border-dashed-button px-4 py-9 text-center">
    <Icon name={topicIcon(current.id)} size="lg" />
    <h3 className="type-lead !font-medium">Nothing here yet</h3>
    <div className="type-small !leading-5 text-secondary">{current.id === "problem" ? current.why : current.question}</div>
    <Button icon="sparkles" loading={finding} onClick={onFind}>{finding ? "Reading the product folder…" : "Find it in the product folder"}</Button>
    <div className="type-caption text-secondary">Suggestions wait for you. Nothing is added by itself.</div>
  </div>;
}

function Extras(props: Props) {
  const { current, suggestions, releases, onDecide } = props;
  return <>
    {!props.lines.length && !suggestions.length && <Empty {...props} />}
    {suggestions.map(name => <Offer key={name} id={name} name={name} release={false} onDecide={onDecide} />)}
    {releases.length > 0 && <h3 className="mt-1.5 type-compact !font-medium">New in your releases</h3>}
    {releases.map(r => <Offer key={r.id} {...r} release onDecide={onDecide} />)}
    {current.id === "never" && <div className="flex items-center gap-2 type-small !leading-4.5 text-secondary">
      <Icon name="lock" /><span className="flex-1">Built in for every product. {builtIns.join(". ")}.</span>
    </div>}
  </>;
}

export function TopicLines(props: Props) {
  const { search, current, lines, onBack, onDelete } = props;
  return <div className="flex flex-col gap-3.5">
    <div>
      <div className="flex items-center gap-2">
        {!search && <button className={iconButton + " min-[1100px]:hidden"} aria-label="Back" onClick={onBack}><Icon name="arrow-left" /></button>}
        <h2 className="min-w-0 flex-1 type-brand !leading-7 wrap-anywhere">{search ? "Search results" : current.name}</h2>
        {!search && current.custom && <button className={iconButton} aria-label="Remove topic" onClick={onDelete}><Icon name="trash" /></button>}
      </div>
      {!search && <p className="type-small !leading-4.5 text-secondary max-[1100px]:hidden">{current.help}</p>}
    </div>
    {!search && <Add key={current.id} {...props} />}
    {lines.length > 0 && <div className="divide-y divide-border rounded-tile shadow-[var(--shadow-hairline)]">
      {lines.map(line => <Row key={line.id} {...props} line={line} searching={Boolean(search)} />)}
    </div>}
    {search && !lines.length && <p className="type-small text-secondary">No matching lines.</p>}
    {!search && <Extras {...props} />}
  </div>;
}
