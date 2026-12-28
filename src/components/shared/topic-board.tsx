"use client";
import { useState, type ReactNode } from "react";
import { Button, Dialog, Icon, Input, Menu, type IconName } from "@/components/ui";
import { builtIns, kinds, type Kind, type Line, type Topic } from "@/lib/topics";
import { writerCount, writerSelection } from "@/lib/memory-prompt";

const icons: Record<string, IconName> = {
  about: "info", features: "checks", price: "tag", audience: "people", never: "prohibit", quotes: "quotes",
  buyers: "people", proof: "proof", problem: "target", play: "game", world: "book", contents: "checks",
};
export const topicIcon = (id: string) => icons[id] ?? "folder";
export const pill = "focus-ring inline-flex items-center justify-center gap-1.5 rounded-full bg-canvas px-3 h-8 shadow-[var(--shadow-hairline)] type-label hover:bg-muted";

type Props = {
  product: string; kind: Kind; topics: Topic[]; lines: Line[]; current: Topic; detail: boolean;
  onOpen: (topic?: Topic, focus?: boolean) => void; onKind: (kind: Kind) => void; onNew: (name: string) => Promise<boolean>;
  search: string; onSearch: (value: string) => void; children: ReactNode;
};

function KindMenu({ kind, onKind }: Pick<Props, "kind" | "onKind">) {
  return <Menu trigger={<button className="focus-ring flex min-h-9 items-center gap-2 rounded-full bg-surface px-3.5 type-label hover:bg-muted">
    {kinds[kind]}<Icon name="chevron-down" size="sm" /></button>}
    items={(Object.keys(kinds) as Kind[]).map(k => ({ label: kinds[k], onSelect: () => onKind(k) }))} />;
}

function AddTopic({ onNew }: Pick<Props, "onNew">) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    if (await onNew(name)) { setName(""); setOpen(false); }
    setBusy(false);
  };
  return <>
    <button className="focus-ring flex h-12 items-center gap-2 px-3 type-label text-secondary hover:text-primary" onClick={() => setOpen(true)}>
      <Icon name="plus" size="sm" />Add a topic
    </button>
    <Dialog open={open} onOpenChange={setOpen} title="Add a topic" footer={<Button loading={busy} disabled={!name.trim()} onClick={save}>Add</Button>}>
      <Input aria-label="Topic name" placeholder="Topic name" maxLength={60} value={name} onChange={e => setName(e.target.value)}
        onKeyDown={e => { if (e.key === "Enter" && !e.nativeEvent.isComposing) void save(); }} />
    </Dialog>
  </>;
}

function Missing({ lines, topics, onOpen, missing }: Pick<Props, "lines" | "topics" | "onOpen"> & { missing?: Topic }) {
  const preview = writerSelection(lines, topics, null);
  return <aside className="min-w-0 self-start rounded-lg bg-surface p-4 wrap-anywhere">
    {missing && <>
      <h2 className="mb-2.5 type-body !font-medium">Still missing</h2>
      <div className="mb-3.5 rounded-md bg-canvas px-3.5 py-3 shadow-[var(--shadow-hairline)]">
        <div className="type-compact !leading-5 !font-medium">{missing.question}</div>
        <div className="mb-2 type-caption !leading-4 text-secondary">{missing.why}</div>
        <button className={pill} onClick={() => onOpen(missing, true)}>Answer</button>
      </div>
    </>}
    <div className={missing ? "border-t border-border pt-3.5" : ""}>
      <p className="mb-2.5 type-caption !leading-4 text-secondary">{writerCount(preview)}</p>
      <Dialog title="What the writer reads" description="Knowledge on every channel" size="wide"
        trigger={<button className="focus-ring flex h-8 items-center gap-1.5 type-label hover:underline"><Icon name="eye" size="sm" />See what the writer reads</button>}>
        <div className="type-compact !leading-5 whitespace-pre-wrap wrap-anywhere">{[...builtIns, "", preview.text].join("\n")}</div>
      </Dialog>
    </div>
  </aside>;
}

function TopicRow({ topic, rows, active, open }: { topic: Topic; rows: Line[]; active: boolean; open: () => void }) {
  const empty = !rows.length;
  return <button onClick={open} aria-current={active || undefined}
    className={`focus-ring flex h-16 w-full items-center gap-3 rounded-md px-3 text-left hover:bg-canvas ${active ? "min-[1100px]:bg-canvas min-[1100px]:shadow-[var(--shadow-hairline)]" : ""}`}>
    <span className={`grid size-8 shrink-0 place-items-center rounded-sm bg-canvas ${empty ? "border border-dashed border-waiting text-waiting" : "text-secondary shadow-[var(--shadow-hairline)]"}`}>
      <Icon name={topicIcon(topic.id)} />
    </span>
    <span className="min-w-0 flex-1">
      <span className={`block truncate type-compact !leading-5 ${active ? "min-[1100px]:!font-medium" : ""}`}>{topic.name}</span>
      <span className={`block truncate type-caption !leading-4 ${empty ? "text-waiting" : "text-secondary"}`}>{empty ? "Empty. " + topic.hint : rows[0].text}</span>
    </span>
    <span className="type-caption text-secondary">{rows.length}</span>
  </button>;
}

export function TopicBoard(props: Props) {
  const { product, topics, current, lines, detail, search, onSearch, onOpen, children } = props;
  const empty = topics.filter(t => !lines.some(m => m.topic === t.id));
  const missing = empty.find(t => t.id !== current.id) ?? empty[0];
  const hideList = detail && !search ? "max-[1100px]:hidden" : "";
  return <div className="flex min-h-full flex-col gap-3 p-4 min-[1100px]:gap-5 min-[1100px]:p-6">
    <header className={`flex flex-wrap items-center gap-3 min-[1100px]:gap-6 min-[1100px]:px-2 ${hideList}`}>
      <div className="min-w-0 wrap-anywhere"><h1 className="type-heading">Knowledge</h1><div className="type-small !leading-4.5 text-secondary">{product} · Socials</div></div>
      <div className="max-[1100px]:hidden"><KindMenu {...props} /></div>
      <label className="flex h-10 w-full items-center gap-2 rounded-full bg-surface px-3.5 text-secondary focus-within:ring-2 focus-within:ring-focus min-[1100px]:ml-auto min-[1100px]:w-82">
        <Icon name="search" /><input type="search" aria-label={"Search " + product} className="min-w-0 flex-1 type-compact text-primary outline-none"
          placeholder={"Search " + product} value={search} onChange={e => onSearch(e.target.value)} />
      </label>
    </header>
    <div className="grid flex-1 grid-cols-1 gap-4 max-[1100px]:content-start min-[1100px]:grid-cols-[min(21vw,300px)_minmax(0,1fr)_min(22vw,316px)] min-[1100px]:gap-6">
      <nav aria-label="Knowledge topics" className={`min-w-0 rounded-lg bg-surface p-2.5 max-[1100px]:p-2 ${hideList} ${search ? "max-[1100px]:hidden" : ""}`}>
        <div className="px-3 pt-1.5 pb-2.5 type-caption !leading-4 text-secondary max-[1100px]:hidden">{topics.length - empty.length} of {topics.length} topics have something</div>
        <div className="grid grid-cols-1 gap-0.5">{topics.map(t => <TopicRow key={t.id} topic={t} active={!search && t.id === current.id} rows={lines.filter(l => l.topic === t.id)} open={() => onOpen(t)} />)}</div>
        <div className="flex flex-wrap items-center justify-between"><AddTopic onNew={props.onNew} /><div className="min-[1100px]:hidden"><KindMenu {...props} /></div></div>
      </nav>
      <section className={`min-w-0 min-[1100px]:pt-1.5 ${detail || search ? "" : "max-[1100px]:hidden"}`}>{children}</section>
      <div className={hideList}><Missing {...props} missing={missing} /></div>
    </div>
  </div>;
}
