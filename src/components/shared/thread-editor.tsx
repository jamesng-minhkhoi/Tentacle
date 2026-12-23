"use client";
import { useState, type ReactNode } from "react";
import { Button, Icon, Spinner, type IconName } from "@/components/ui";

type Person = { name: string; avatarUrl: string | null };

/** The account's round picture, as people see it in the feed. */
function Face({ name, avatarUrl, small }: Person & { small?: boolean }) {
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted ${small ? "size-6 type-micro text-neutral" : "size-10 type-body"}`}>
      {/* A profile picture from Buffer: too small to be worth re-encoding. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {avatarUrl ? <img src={avatarUrl} alt="" referrerPolicy="no-referrer" className="size-full object-cover" /> : Array.from(name)[0]?.toUpperCase()}
    </span>
  );
}

export type PartTool = { icon: IconName; label: string; /** For people who can't see which part it belongs to. */ name: string; busy?: boolean; onClick: () => void };

function Tool({ icon, label, name, busy, onClick }: PartTool) {
  return (
    <button type="button" aria-label={name} aria-busy={busy || undefined} disabled={busy} onClick={onClick}
      className="focus-ring inline-flex h-9 items-center gap-1.25 rounded-full px-2 type-small text-secondary transition-colors duration-(--duration-quick) ease-(--ease-smooth-out) hover:text-primary">
      {busy ? <Spinner size="md" tone="current" decorative /> : <Icon name={icon} size="notice" />}{label}
    </button>
  );
}

/** One part of a post, written where it will be read. Tools show on the part being edited. */
export function ThreadPart({ index, person, source, words, media, tools, count, over, below, onMove }: {
  index: number; person: Person; /** Where its words came from. */ source?: string; words: ReactNode; media?: ReactNode; tools?: PartTool[]; /** "280/500" */ count?: string; over?: boolean; below?: ReactNode;
  /** Set when parts can change places. */ onMove?: (from: number, to: number) => void;
}) {
  const [over_, setOver] = useState(false);
  const type = "application/x-tentacle-part";
  return (
    <li className="group/part flex gap-3.5" onDragOver={(event) => { if (onMove && event.dataTransfer.types.includes(type)) { event.preventDefault(); setOver(true); } }} onDragLeave={() => setOver(false)}
      onDrop={(event) => { setOver(false); const from = event.dataTransfer.getData(type); if (!onMove || !from) return; event.preventDefault(); onMove(Number(from), index); }}>
      <span className="flex flex-col items-center"><Face {...person} /><span aria-hidden className="my-1.5 w-0.5 flex-1 rounded-full bg-border group-last/parts:group-last/part:hidden" /></span>
      <div className={`min-w-0 flex-1 rounded-sm pb-4 ${over_ ? "bg-surface" : ""}`}>
        <div className="flex min-h-5 items-center justify-between gap-2">
          <p className="min-w-0 truncate type-body !font-medium">{person.name}{source && <span className="ml-1 type-small text-secondary">{source}</span>}</p>
          {onMove && <span draggable title="Drag to reorder" onDragStart={(event) => { event.dataTransfer.setData(type, String(index)); event.dataTransfer.effectAllowed = "move"; }} className="cursor-grab text-secondary"><Icon name="drag" size="notice" /></span>}
        </div>
        <div className="mt-0.5">{words}</div>
        {media}
        {(tools || count) && (
          <div className="mt-1 -ml-2 flex flex-wrap items-center">
            {tools?.map((t) => <Tool key={t.label} {...t} />)}
            {count && <span className={`ml-auto type-label ${over ? "text-danger" : "text-secondary"}`}>{count}</span>}
          </div>
        )}
        {below && <div className="mt-2 flex flex-col gap-2">{below}</div>}
      </div>
    </li>
  );
}

/** The whole post in one box, with its parts joined by a line. */
export function ThreadEditor({ person, children, onAddPart, onAddLink }: { person: Person; children: ReactNode; onAddPart?: () => void; onAddLink?: () => void }) {
  return (
    <div className="rounded-lg px-5 pt-4.5 pb-4 shadow-[var(--shadow-hairline)]">
      <ol aria-label="Your post" className="group/parts">{children}</ol>
      {(onAddPart ?? onAddLink) && (
        <div className="flex items-center gap-3.5">
          <span className="flex w-10 justify-center"><Face {...person} small /></span>
          <div className="flex flex-wrap gap-2">
            {onAddPart && <Button icon="plus" onClick={onAddPart}>Add a part</Button>}
            {onAddLink && <Button icon="link" onClick={onAddLink}>Add your link</Button>}
          </div>
        </div>
      )}
    </div>
  );
}

/** Stands in for a picture where a thread shows in a list. */
export function ThreadMark({ parts }: { parts: number }) {
  const dots = parts === 2 ? [13, 31] : [7, 22, 37];
  return (
    <span className="flex h-[103px] w-[58px] shrink-0 flex-col items-center justify-center gap-2 rounded-thumb bg-surface type-caption !font-medium">
      <svg aria-hidden width="14" height="44" viewBox="0 0 14 44"><path d={`M7 ${dots[0]}V${dots.at(-1)}`} className="stroke-disabled" strokeWidth="2" />{dots.map((y) => <circle key={y} cx="7" cy={y} r="5" className="fill-primary" />)}</svg>
      {parts} parts
    </span>
  );
}
