"use client";
import { useId, type ComponentProps, type ReactNode } from "react";
import { Icon, PostThumb, Spinner, type IconName } from "@/components/ui";
import type { MediaItem } from "@/lib/types";
import { FileDrop } from "./file-drop";
import { MediaDots } from "./post-tile";

/** Label, control and what is wrong with it. `aside` sits at the end of the label line. */
export function ComposerField({ label, aside, problems = [], grow, children }: { label: string; aside?: ReactNode; problems?: string[]; grow?: boolean; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className={`flex flex-col gap-2 ${grow ? "flex-1" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <span id={id} className="type-small text-secondary">{label}</span>
        {aside && <span className="flex flex-wrap gap-x-3">{aside}</span>}
      </div>
      {children}
      <div role="alert" className="empty:hidden">
        {problems.map((text) => <p key={text} className="type-small text-danger">{text}</p>)}
      </div>
    </div>
  );
}

export function CaptionBox({ invalid, ...rest }: Pick<ComponentProps<"textarea">, "value" | "onChange" | "readOnly" | "autoFocus" | "placeholder"> & { invalid?: boolean }) {
  return (
    <textarea aria-label="Caption" aria-invalid={invalid || undefined} {...rest}
      className="block min-h-[150px] w-full flex-1 resize-none rounded-tile bg-canvas p-3.5 type-body !leading-normal text-primary shadow-[var(--input-shadow)] outline-none placeholder:text-secondary read-only:text-secondary focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-focus" />
  );
}

/** Last line of the form: when it goes out on the left, the one action on the right. */
export function ComposerFooter({ children, action }: { children: ReactNode; action: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1.5 gap-y-2 type-small text-secondary">{children}</div>
      {action}
    </div>
  );
}

const small = "focus-ring flex size-6 items-center justify-center rounded-full bg-canvas text-primary shadow-[var(--shadow-hairline)] disabled:invisible";

/** Pictures in posting order. Click one to preview it; hover or focus shows remove and move. */
export function MediaStrip({ items, selected, busy, locked, accept, onSelect, onAdd, onRemove, onMove }: {
  items: MediaItem[]; selected: number; busy?: boolean; locked?: boolean; accept: string;
  onSelect: (index: number) => void; onAdd: (files: File[]) => void; onRemove: (index: number) => void; onMove: (from: number, to: number) => void;
}) {
  const strip = (open?: () => void) => (
    <div className="flex flex-wrap gap-2">
      {items.map((item, i) => (
        <div key={`${item.file}-${i}`} className="group relative">
          <button type="button" aria-label={`Preview file ${i + 1} of ${items.length}`} aria-pressed={i === selected} onClick={() => onSelect(i)} className="focus-ring block rounded-[10px]">
            <PostThumb media={item} size="media" />
          </button>
          {open && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-end justify-between p-1 opacity-0 transition-opacity duration-(--duration-quick) ease-(--ease-smooth-out) group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100">
              <button type="button" aria-label={`Remove file ${i + 1}`} onClick={() => onRemove(i)} className={small}><Icon name="close" size="sm" /></button>
              <span className="flex w-full justify-between">
                <button type="button" aria-label={`Move file ${i + 1} earlier`} disabled={i === 0} onClick={() => onMove(i, i - 1)} className={small}><Icon name="arrow-left" size="sm" /></button>
                <button type="button" aria-label={`Move file ${i + 1} later`} disabled={i === items.length - 1} onClick={() => onMove(i, i + 1)} className={small}><Icon name="arrow-right" size="sm" /></button>
              </span>
            </div>
          )}
        </div>
      ))}
      {open && (
        <button type="button" aria-label="Add media" aria-busy={busy || undefined} disabled={busy} onClick={open}
          className="focus-ring flex h-[103px] w-[58px] items-center justify-center rounded-[10px] border border-dashed border-dashed-strong bg-canvas text-[22px] text-secondary transition-colors duration-(--duration-quick) ease-(--ease-smooth-out) hover:bg-surface">
          {busy ? <Spinner decorative /> : "+"}
        </button>
      )}
    </div>
  );
  if (locked) return strip();
  return <FileDrop accept={accept} label="Add media" onFiles={onAdd}>{strip}</FileDrop>;
}

const postActions: IconName[] = ["heart", "comment", "repost", "send"];

function WordsPreview({ name, avatarUrl, text }: { name: string; avatarUrl: string | null; text: string }) {
  return (
    <div className="flex h-full gap-3 overflow-y-auto bg-canvas p-4 text-ink">
      <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted type-body">
        {/* A profile picture from Buffer: too small to be worth re-encoding. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {avatarUrl ? <img src={avatarUrl} alt="" referrerPolicy="no-referrer" className="size-full object-cover" /> : name.charAt(0).toUpperCase()}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex gap-1.5 type-body"><span className="truncate font-medium">{name}</span><span className="shrink-0 text-secondary">now</span></div>
        <p className={`type-body !leading-[1.4] break-words whitespace-pre-wrap ${text ? "" : "text-secondary"}`}>{text || "Your words show up here"}</p>
        <div aria-hidden className="flex gap-4 pt-2 pb-1 text-neutral">{postActions.map((icon) => <Icon key={icon} name={icon} size="lg" />)}</div>
      </div>
    </div>
  );
}

/** How the post looks on one channel: its pictures, or a text post when it has none. */
export function PostPreview({ service, name, avatarUrl, text, media, index, onIndex }: {
  service: string; name: string; avatarUrl: string | null; text: string; media: MediaItem[]; index: number; onIndex: (index: number) => void;
}) {
  const current = media[index];
  return (
    <section aria-label={`Preview on ${service}`} className="shrink-0 [filter:drop-shadow(var(--shadow-preview))]">
      <div className="relative h-[533px] w-[300px] overflow-hidden rounded-dialog bg-canvas">
        {current ? (
          <button type="button" aria-label={media.length > 1 ? "Show the next file" : "File 1 of 1"} onClick={() => onIndex((index + 1) % media.length)} className="focus-ring block size-full rounded-dialog -outline-offset-2">
            <PostThumb media={current} size="fill" />
          </button>
        ) : <WordsPreview name={name} avatarUrl={avatarUrl} text={text} />}
        <MediaDots count={media.length} active={index} size="md" />
      </div>
    </section>
  );
}
