"use client";
import type { ReactNode } from "react";
import { Button, Icon, Input, ProductAvatar, Select, type IconName, type SelectOption } from "@/components/ui";
import { ViewSwitch } from "./view-switch";

export type PromoState = "add" | "todo" | "later" | "posted" | "none";
export type PromoProduct = { id: string; name: string; icon: string | null };
export type PromoRow = { id: string; name: string; meta: string; icon: IconName; cells: PromoState[] };

const marks: Record<Exclude<PromoState, "none">, { icon: IconName; label: string; look: string }> = {
  add: { icon: "plus", label: "Add", look: "bg-surface text-secondary hover:bg-muted hover:text-primary" },
  todo: { icon: "circle", label: "To do", look: "bg-waiting-bg text-waiting" },
  later: { icon: "clock", label: "Later", look: "bg-muted text-secondary" },
  posted: { icon: "check", label: "Posted", look: "bg-success-bg text-success" },
};

function Mark({ state }: { state: Exclude<PromoState, "none"> }) {
  return <span className={`grid size-8 place-items-center rounded-full ${marks[state].look}`}><Icon name={marks[state].icon} /></span>;
}

export function PromoTile({ icon }: { icon: IconName }) {
  return <span className="grid size-9 shrink-0 place-items-center rounded-sm bg-canvas text-secondary shadow-[var(--shadow-hairline)]"><Icon name={icon} size="lg" /></span>;
}

export function PromoName({ row }: { row: Pick<PromoRow, "name" | "meta" | "icon"> }) {
  return <span className="flex min-w-0 items-center gap-3">
    <PromoTile icon={row.icon} />
    <span className="min-w-0"><span className="block truncate type-compact">{row.name}</span><span className="block truncate type-caption text-secondary">{row.meta}</span></span>
  </span>;
}

export type PromoFilter = { label: string; value: string; options: SelectOption[]; onChange: (value: string) => void };

/** The title row and filters above every view of Places. */
export function PromoFrame({ views, search, onSearch, searchLabel, filters, legend, action, note, hideOnPhone, children }: {
  views: { label: string; href: string; current: boolean }[]; search: string; onSearch: (value: string) => void; searchLabel: string;
  filters: PromoFilter[]; legend?: boolean; action: ReactNode; note?: string; hideOnPhone?: boolean; children: ReactNode;
}) {
  const hide = hideOnPhone ? "max-lg:hidden" : "";
  return <div className="flex min-h-full flex-col gap-3 p-4 lg:p-6">
    <header className={`flex flex-wrap items-center gap-3 lg:gap-4 lg:px-2 ${hide}`}>
      <h1 className="mr-auto type-heading lg:mr-2">Places</h1>
      <span className="order-last w-full lg:order-none lg:w-auto"><ViewSwitch label="Places shown" views={views} /></span>
      <span className="order-last w-full lg:order-none lg:w-70"><Input icon="search" aria-label={searchLabel} placeholder={searchLabel} value={search} onChange={(e) => onSearch(e.target.value)} /></span>
      <span className="lg:ml-auto">{action}</span>
    </header>
    {filters.length > 0 && <div className={`flex flex-wrap items-center gap-2 ${hide}`}>
      {filters.map((f) => <span key={f.label} className="w-44 max-sm:w-full"><Select value={f.value} options={f.options} placeholder={f.label} onValueChange={f.onChange} /></span>)}
      {legend && <span className="ml-auto flex flex-wrap items-center gap-4 type-caption text-secondary max-lg:hidden">
        {(["add", "todo", "later", "posted"] as const).map((s) => <span key={s} className="flex items-center gap-1.5"><Mark state={s} />{marks[s].label}</span>)}
        <span>· does not fit</span>
      </span>}
    </div>}
    {children}
    {note && <p className={`px-3 type-caption text-secondary ${hide}`}>{note}</p>}
  </div>;
}

/** Places down, products across. On a narrow screen only the lists a place is on are shown. */
export function PromoTable({ products, rows, onOpen, onCell, onProduct }: {
  products: PromoProduct[]; rows: PromoRow[]; onOpen: (placeId: string) => void;
  onCell: (placeId: string, product: number, state: PromoState) => void; onProduct: (product: number) => void;
}) {
  const columns = { gridTemplateColumns: `minmax(0,1fr) repeat(${products.length}, minmax(44px,72px))` };
  return <div className="rounded-lg shadow-[var(--shadow-hairline)]">
    <div style={columns} className="grid items-end gap-1 px-3 py-2.5 max-lg:hidden">
      <span className="type-caption text-secondary">Place</span>
      {products.map((p, i) => <button key={p.id} type="button" aria-label={`What fits ${p.name}`} title={p.name} onClick={() => onProduct(i)}
        className="focus-ring flex min-w-0 flex-col items-center gap-1 rounded-sm py-1 hover:bg-surface">
        <ProductAvatar name={p.name} icon={p.icon} size="sm" />
        <span className="w-full truncate text-center type-caption text-secondary">{p.name}</span>
      </button>)}
    </div>
    {rows.map((row) => <div key={row.id} style={columns} className="grid items-center gap-1 border-t border-border px-3 py-2 max-lg:!flex max-lg:first:border-t-0">
      <button type="button" onClick={() => onOpen(row.id)} className="focus-ring min-h-11 min-w-0 rounded-sm text-left max-lg:flex-1"><PromoName row={row} /></button>
      {row.cells.map((state, i) => <span key={products[i].id} className={`flex justify-center ${state === "add" || state === "none" ? "max-lg:hidden" : "max-lg:items-center max-lg:gap-1"}`}>
        {state !== "none" && state !== "add" && <span className="lg:hidden"><ProductAvatar name={products[i].name} icon={products[i].icon} size="sm" /></span>}
        {state === "none" ? <span className="text-neutral" aria-label={`Does not fit ${products[i].name}`}>·</span>
          : <button type="button" className="focus-ring rounded-full" aria-label={`${marks[state].label}: ${row.name} for ${products[i].name}`} onClick={() => onCell(row.id, i, state)}><Mark state={state} /></button>}
      </span>)}
    </div>)}
  </div>;
}

export function PromoMore({ onClick }: { onClick: () => void }) {
  return <div className="flex justify-center"><Button onClick={onClick}>Show more</Button></div>;
}

export function PromoSkipList({ rows }: { rows: { id: string; name: string; url: string | null; reason: string }[] }) {
  return <ul className="rounded-lg shadow-[var(--shadow-hairline)]">
    {rows.map((r) => <li key={r.id} className="flex gap-4 border-t border-border p-4 first:border-t-0">
      <span className="pt-0.5 text-secondary"><Icon name="prohibit" size="lg" /></span>
      <div className="min-w-0 wrap-anywhere"><div className="type-compact !font-medium">{r.name}</div><div className="type-caption text-secondary">{r.reason}</div></div>
    </li>)}
  </ul>;
}
