"use client";
import { useState } from "react";
import { Button, Dialog, Icon, Menu, Textarea } from "@/components/ui";
import { channelLabels, type ChannelName } from "@/lib/channels";
import { toneWords, voiceExamplesNeeded } from "@/lib/topics";
import type { MemoryItem } from "@/lib/types";

import { LanguageChip } from "./language-picker";

type Section = "Sounds like" | "Words to avoid" | "Posts you wrote";
type Props = {
  channel: ChannelName; items: MemoryItem[]; learning: boolean; onLearn: () => void;
  productLanguages?: string[]; productName?: string;
  onLanguage?: (item: MemoryItem, languages: string[] | null) => void;
  onLimit: (item: MemoryItem, channel: ChannelName | null) => void;
  onRemove: (item: MemoryItem) => void; onEdit: (item: MemoryItem, text: string) => void;
  onAdd: (part: "voice" | "voice-example", text: string) => Promise<boolean>;
};
const prefix = "Never use: ";
const sectionOf = (item: MemoryItem): Section => item.part === "voice-example" ? "Posts you wrote" :
  /^Never use:/i.test(item.text) ? "Words to avoid" : "Sounds like";
const valueOf = (item: MemoryItem) => item.part !== "voice" ? item.text : item.text.replace(/^Never use:\s*/i, "");
const chip = "focus-ring inline-flex items-center gap-1 rounded-full bg-neutral-bg px-2.5 min-h-6 type-caption !font-medium text-neutral";
const reveal = "pointer-fine:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100";
const grid = "grid grid-cols-1 items-center gap-2 sm:grid-cols-[min(14vw,170px)_minmax(0,1fr)] sm:gap-4";

function Editor({ section, item, onAdd, onEdit, close }: Pick<Props, "onAdd" | "onEdit"> & {
  section: Section; item?: MemoryItem; close: () => void;
}) {
  const [text, setText] = useState(item ? valueOf(item) : "");
  const [busy, setBusy] = useState(false);
  const post = section === "Posts you wrote";
  const start = section === "Words to avoid" ? prefix : "";
  const save = async () => {
    const value = start + text.trim();
    if (item) { onEdit(item, value); close(); return; }
    setBusy(true);
    if (await onAdd(post ? "voice-example" : "voice", value)) close();
    else setBusy(false);
  };
  return <Dialog title={section} open onOpenChange={open => { if (!open) close(); }}
    footer={<><Button variant="quiet" onClick={close}>Cancel</Button><Button loading={busy} onClick={save} disabled={!text.trim()}>Save</Button></>}>
    <Textarea autoFocus aria-label={section} rows={post ? 6 : 3} maxLength={post ? 2000 : 300 - start.length} value={text}
      placeholder={start ? "Separate words or phrases with commas" : section} onChange={e => setText(e.target.value)} />
  </Dialog>;
}

function Contents({ item, edit, onEdit, onRemove }: Pick<Props, "onEdit" | "onRemove"> & { item: MemoryItem; edit: () => void }) {
  const words = toneWords(valueOf(item));
  if (sectionOf(item) !== "Words to avoid" || !words.length) return (
    <button className="focus-ring text-left whitespace-pre-wrap wrap-anywhere" title={item.evidence} onClick={edit}>{item.text}</button>
  );
  const drop = (index: number) => {
    if (words.length === 1) onRemove(item);
    else onEdit(item, prefix + words.filter((_, i) => i !== index).join(", "));
  };
  return <div className="flex flex-wrap gap-1.5">
    {words.map((word, i) => <span key={i} className="inline-flex max-w-full items-center gap-1 rounded-full bg-neutral-bg py-1 pr-2 pl-2.5">
      <button className="focus-ring min-w-0 text-left wrap-anywhere" onClick={edit}>{word}</button>
      <button className="focus-ring text-secondary" aria-label={"Remove " + word} onClick={() => drop(i)}><Icon name="close" size="sm" /></button>
    </span>)}
  </div>;
}

function ToneRow(props: Props & { section: Section }) {
  const { section, channel, items, productLanguages, productName, onLanguage, onLimit, onRemove, learning, onLearn } = props;
  const rows = items.filter(m => sectionOf(m) === section);
  const [editing, setEditing] = useState<{ item?: MemoryItem } | null>(null);
  const posts = section === "Posts you wrote";
  const label = channelLabels[channel];
  return <div className={grid + " group border-t border-border py-3 type-compact !leading-[19px]"}>
    <div className="flex flex-wrap items-center gap-2 font-medium">{section}
      {!posts && <button onClick={() => setEditing({})} aria-label={"Add to " + section} className={"focus-ring grid size-6 place-items-center " + (rows.length ? reveal : "")}><Icon name="plus" /></button>}
    </div>
    <div className="grid min-w-0 grid-cols-1 gap-2">
      {rows.map(item => <div key={item.id} className="grid min-w-0 items-center gap-2 sm:grid-cols-[minmax(0,1fr)_132px_min(15vw,180px)] sm:gap-4">
        <Contents {...props} item={item} edit={() => setEditing({ item })} />
        <div className="flex min-w-0 items-center max-sm:empty:hidden">
          {productLanguages && (
            <LanguageChip languages={item.languages} productLanguages={productLanguages} productName={productName} subtleWhenAll
              onChange={onLanguage ? (langs) => onLanguage(item, langs) : undefined} />
          )}
        </div>
        <div className="flex items-center justify-between gap-1">
          <Menu trigger={<button className={chip}>{item.channel ? label : "Every channel"}</button>} items={[
            { label: "Every channel", onSelect: () => onLimit(item, null) },
            { label: "Only " + label, onSelect: () => onLimit(item, channel) },
          ]} />
          <button aria-label={"Remove " + item.text} onClick={() => onRemove(item)} className={"focus-ring grid size-6 place-items-center " + reveal}><Icon name="close" size="sm" /></button>
        </div>
      </div>)}
      {posts && <div className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_min(15vw,180px)] sm:gap-4">
        <div>
          {rows.length < voiceExamplesNeeded && <p className="type-small !leading-5 text-secondary">Paste {voiceExamplesNeeded} or more and Tentacle learns your voice from them.</p>}
          <button className="focus-ring flex h-8 items-center gap-1 type-label" onClick={() => setEditing({})}><Icon name="plus" size="sm" />Paste a post</button>
        </div>
        {rows.length >= voiceExamplesNeeded ? <Button size="sm" onClick={onLearn} loading={learning}>{learning ? "Reading your posts…" : "Learn my voice"}</Button>
          : !rows.length && <span className={chip + " justify-self-start"}>Every channel</span>}
      </div>}
      {!rows.length && !posts && <button className="focus-ring text-left type-small text-secondary" onClick={() => setEditing({})}>{section === "Sounds like" ? "Add a habit" : "Add words"}</button>}
    </div>
    {editing && <Editor {...props} {...editing} close={() => setEditing(null)} />}
  </div>;
}

export function ToneTable(props: Props) {
  return <section aria-label="Tone">
    <h2 className="mb-1 type-subheading !leading-6">Tone</h2>
    <ToneRow {...props} section="Sounds like" />
    <ToneRow {...props} section="Words to avoid" />
    <ToneRow {...props} section="Posts you wrote" />
  </section>;
}
