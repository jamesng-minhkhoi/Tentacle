"use client";
import { useState, type ReactNode } from "react";
import { Icon, Menu, Popover, type MenuItem } from "@/components/ui";
import type { FormatPart } from "@/lib/types";

export function AddLine({ label, onClick }: { label: string; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="focus-ring inline-flex h-8 items-center gap-1.5 self-start rounded-sm type-label hover:underline"><Icon name="plus" size="sm" />{label}</button>;
}

export function PartComposer({ name, status, reason, onName, onSave, onRemove, languageMenu, children }: {
  name: string; status: string; reason: string; onName: (name: string) => void; onSave: () => void; onRemove: () => void; languageMenu?: ReactNode; children: ReactNode;
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreButton = <button type="button" aria-label="More" className="focus-ring grid size-8 place-items-center rounded-full text-neutral hover:bg-surface"><Icon name="more" /></button>;
  return (
    <section aria-label="Composer" className="flex min-w-0 flex-col gap-3 px-2 py-1.5">
      <div>
        <div className="flex items-center gap-2.5">
          <input aria-label="Format name" value={name} maxLength={60} onChange={e => onName(e.target.value)} onBlur={onSave}
            onKeyDown={enter} className="focus-ring min-w-0 flex-1 type-brand !leading-7 !tracking-[-.02em]" />
          <span role="status" className="type-caption text-secondary">{status}</span>
          {languageMenu ? (
            <Popover compact open={moreOpen} onOpenChange={setMoreOpen} label="Format options" trigger={moreButton}>
              {languageMenu}
              <div className="my-2 border-t border-border" />
              <button type="button" onClick={() => { setMoreOpen(false); onRemove(); }}
                className="focus-ring flex min-h-9 w-full items-center rounded-sm px-1 text-left type-compact text-danger hover:bg-surface">
                Remove format
              </button>
            </Popover>
          ) : (
            <Menu trigger={moreButton} items={[{ label: "Remove format", onSelect: onRemove, danger: true }]} />
          )}
        </div>
        <div className="type-small !leading-4.5 text-secondary">{reason}</div>
      </div>
      {children}
    </section>
  );
}

function enter(e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
    e.preventDefault();
    e.currentTarget.blur();
  }
}

type PartProps = {
  part: FormatPart; index: number; count: number; places: string[] | null; children?: ReactNode;
  onChange: (values: Partial<FormatPart>, save?: boolean) => void; onSave: () => void;
  samePost?: boolean; onTogglePost?: () => void;
  onMove: (from: number, to: number) => void; onRemove: () => void;
};

const dragType = "application/x-tentacle-part";

function Handle({ part, index, count, onMove, menu }: PartProps & { menu: MenuItem[] }) {
  return (
    <div className="relative -mx-1">
      <button type="button" draggable aria-label={`Move ${part.label}`} aria-keyshortcuts="ArrowUp ArrowDown"
        className="focus-ring grid size-6 cursor-grab place-items-center rounded-xs text-disabled hover:text-secondary"
        onDragStart={e => { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData(dragType, String(index)); }}
        onKeyDown={e => {
          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
          e.preventDefault();
          const to = index + (e.key === "ArrowUp" ? -1 : 1);
          if (to >= 0 && to < count) onMove(index, to);
        }}>
        <Icon name="drag" />
      </button>
      <Menu items={menu} trigger={<button aria-label={`Options for ${part.label}`}
        className="focus-ring absolute top-6 grid size-6 place-items-center rounded-full text-secondary hover:bg-surface pointer-fine:opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100"><Icon name="more" /></button>} />
    </div>
  );
}

export function EditablePart(props: PartProps) {
  const { part, index, count, onMove, onChange, onSave, onRemove, children, places } = props;
  const [example, setExample] = useState(false);
  const menu = [
    { label: example ? "Hide example" : "Edit example", onSelect: () => setExample(!example) },
    ...(!places && index > 0 && props.onTogglePost ? [{
      label: props.samePost ? "Start a new post" : "Same post as above", onSelect: props.onTogglePost,
    }] : []),
    { label: "Move up", disabled: index === 0, onSelect: () => onMove(index, index - 1) },
    { label: "Move down", disabled: index === count - 1, onSelect: () => onMove(index, index + 1) },
    ...(places?.filter(place => place !== part.place).map(place => ({ label: "Use as " + place, onSelect: () => onChange({ place }, true) })) ?? []),
    { label: "Remove part", disabled: count === 1, onSelect: onRemove, danger: true },
  ];
  return (
    <div className="group flex gap-2 rounded-tile py-3.5 pr-3.5 pl-2.5 shadow-[var(--shadow-hairline)]"
      onDragOver={e => { if (e.dataTransfer.types.includes(dragType)) e.preventDefault(); }}
      onDrop={e => {
        if (!e.dataTransfer.types.includes(dragType)) return;
        e.preventDefault();
        const from = Number(e.dataTransfer.getData(dragType));
        if (Number.isInteger(from) && from >= 0 && from < count) onMove(from, index);
      }}>
      <Handle {...props} menu={menu} />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-baseline gap-2.5">
          <input className="focus-ring min-w-0 flex-1 type-compact !leading-[19px] !font-medium" aria-label={`Label ${index + 1}`}
            maxLength={60} value={part.label} onChange={e => onChange({ label: e.target.value })} onBlur={onSave} onKeyDown={enter} />
          <span className="type-caption text-secondary">{part.place}</span>
        </div>
        <textarea rows={1} className="focus-ring -mt-1 w-full resize-none field-sizing-content type-small !leading-4.5 text-secondary"
          aria-label={`Hint ${index + 1}`} placeholder="Add a hint" maxLength={160} value={part.hint} onChange={e => onChange({ hint: e.target.value })} onBlur={onSave} onKeyDown={enter} />
        {example && <textarea className="focus-ring min-h-16 w-full rounded-sm bg-surface p-2 type-small" aria-label={`Example ${index + 1}`}
          placeholder="Example words" maxLength={500} value={part.example} onChange={e => onChange({ example: e.target.value })} onBlur={onSave} onKeyDown={enter} />}
        {children}
      </div>
    </div>
  );
}
