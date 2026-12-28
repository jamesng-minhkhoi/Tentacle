"use client";
import { useState, type ReactNode } from "react";
import { Button, IconButton, ProductAvatar, Textarea, type IconName } from "@/components/ui";
import { AutoSaveField } from "./auto-save-field";
import { PromoName, PromoTile, type PromoProduct, type PromoState } from "./promo-table";
import { StatusChip } from "./status-chip";

/** The list stays beside the open place. On a narrow screen only the place shows. */
export function PromoSplit({ rows, current, onOpen, children }: {
  rows: { id: string; name: string; meta: string; icon: IconName }[]; current: string; onOpen: (id: string) => void; children: ReactNode;
}) {
  return <div className="flex items-start gap-6">
    <ul className="w-100 shrink-0 rounded-lg shadow-[var(--shadow-hairline)] max-xl:w-72 max-lg:hidden">
      {rows.map((r) => <li key={r.id} className="border-t border-border first:border-t-0">
        <button type="button" aria-current={r.id === current || undefined} onClick={() => onOpen(r.id)}
          className={`focus-ring w-full px-3 py-2.5 text-left hover:bg-surface ${r.id === current ? "bg-surface" : ""}`}><PromoName row={r} /></button>
      </li>)}
    </ul>
    <div className="flex min-w-0 flex-1 flex-col gap-5">{children}</div>
  </div>;
}

export function PromoDetail({ icon, name, meta, facts, href, onClose, onRemove }: {
  icon: IconName; name: string; meta: string; facts: [string, string | null][]; href: string; onClose: () => void; onRemove?: () => void;
}) {
  return <section>
    <div className="flex flex-wrap items-center gap-3">
      <PromoTile icon={icon} />
      <div className="min-w-0 flex-1 basis-48 wrap-anywhere"><h2 className="type-heading">{name}</h2><div className="type-caption text-secondary">{meta}</div></div>
      {onRemove && <IconButton icon="trash" label="Delete this place" variant="quiet" onClick={onRemove} />}
      <Button icon="external" href={href} external>Open</Button>
      <IconButton icon="close" label="Close" variant="quiet" onClick={onClose} />
    </div>
    <dl className="mt-4">
      {facts.filter(([, text]) => text).map(([label, text]) => <div key={label} className="flex gap-4 border-t border-border py-3 max-sm:flex-col max-sm:gap-1">
        <dt className="w-24 shrink-0 type-caption text-secondary">{label}</dt><dd className="min-w-0 flex-1 type-compact wrap-anywhere">{text}</dd>
      </div>)}
    </dl>
  </section>;
}

export type PromoPostProps = {
  product: PromoProduct; state: PromoState; text: string; postedOn: string | null; link: string; result: string; writing: boolean;
  onText: (value: string) => void; onWrite: () => void; onCopy: (value: string) => void; onState: (state: "todo" | "later" | "posted") => void;
  onRemove: () => void; onField: (field: "link" | "result", value: string) => Promise<string | null>;
};
const chips = { todo: "to do", later: "later", posted: "posted" } as const;

/** One product's post for this place, and where it stands. */
export function PromoPost(p: PromoPostProps) {
  const [typed, setTyped] = useState(p.text);
  const [known, setKnown] = useState(p.text);
  if (known !== p.text) { setKnown(p.text); setTyped(p.text); }
  const on = p.state === "todo" || p.state === "later" || p.state === "posted" ? chips[p.state] : null;
  return <section className="rounded-card p-4 shadow-[var(--shadow-hairline)]">
    <div className="mb-3 flex flex-wrap items-center gap-2.5">
      <ProductAvatar name={p.product.name} icon={p.product.icon} size="sm" />
      <h3 className="type-body !font-medium">{p.product.name}’s post</h3>
      {on && <StatusChip object="place" state={on} />}
      <span className="ml-auto"><Button size="sm" icon="copy" disabled={!typed.trim()} onClick={() => p.onCopy(typed)}>Copy</Button></span>
    </div>
    <Textarea aria-label={`${p.product.name}’s post`} rows={6} maxLength={6000} value={typed} placeholder="Write it here, or let Tentacle draft it from Knowledge"
      onChange={(e) => setTyped(e.target.value)} onBlur={() => { if (typed !== p.text) p.onText(typed); }} />
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <Button size="sm" icon="pencil" loading={p.writing} onClick={p.onWrite}>Write for this place</Button>
      <span className="ml-auto flex flex-wrap gap-2">
        {on && <Button size="sm" variant="quiet" onClick={p.onRemove}>Take off the list</Button>}
        {p.state === "posted" ? <Button size="sm" onClick={() => p.onState("todo")}>Not posted</Button> : <>
          {p.state !== "later" && <Button size="sm" onClick={() => p.onState("later")}>Later</Button>}
          {p.state === "later" && <Button size="sm" onClick={() => p.onState("todo")}>To do</Button>}
          <Button size="sm" variant="primary" onClick={() => p.onState("posted")}>Mark as posted</Button>
        </>}
      </span>
    </div>
    {p.state === "posted" && <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4">
      <p className="type-caption text-secondary">Posted {p.postedOn}</p>
      <AutoSaveField label="Link to the post" value={p.link} placeholder="https://" maxLength={2000} onSave={(v) => p.onField("link", v)} />
      <AutoSaveField label="How did it do?" value={p.result} placeholder="Views, installs, replies" maxLength={500} onSave={(v) => p.onField("result", v)} />
    </div>}
  </section>;
}

export function PromoOthers({ rows, onPick, onAdd }: {
  rows: { product: PromoProduct; status: string; listed: boolean; fits: boolean }[]; onPick: (id: string) => void; onAdd: (id: string) => void;
}) {
  return <section>
    <h3 className="mb-1 type-body !font-medium">Your other products</h3>
    <ul>{rows.map(({ product, status, listed, fits }) => <li key={product.id} className="flex items-center gap-3 border-t border-border py-2">
      <button type="button" onClick={() => onPick(product.id)} className="focus-ring flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-sm text-left">
        <ProductAvatar name={product.name} icon={product.icon} size="sm" />
        <span className="min-w-0"><span className="block truncate type-compact">{product.name}</span><span className="block type-caption text-secondary">{status}</span></span>
      </button>
      {!listed && <Button size="sm" variant={fits ? "secondary" : "quiet"} onClick={() => onAdd(product.id)}>Add</Button>}
    </li>)}</ul>
  </section>;
}
