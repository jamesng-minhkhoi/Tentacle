"use client";
import { useId, type ReactNode } from "react";
import { Icon, Input, mediaUrl, ProductAvatar, Spinner, type IconName } from "@/components/ui";

const sizes = { sm: "size-9", md: "size-10", lg: "size-14" };
const box = "flex shrink-0 items-center justify-center overflow-hidden rounded-[var(--product-icon-radius)]";

/** An app as it looks on a phone. Without anything in it, it holds the place of one still to pick. */
export function AppTile({ file, src, icon, letter, size = "md" }: { /** Saved on this Mac. */ file?: string; /** Apple's address, while searching. */ src?: string; icon?: IconName; letter?: string; size?: keyof typeof sizes }) {
  const picture = file ? mediaUrl(file) : src;
  if (!picture && !icon && !letter) return <span aria-hidden className={`${box} ${sizes[size]} border-[1.5px] border-dashed border-display-muted`} />;
  return (
    <span aria-hidden className={`${box} ${sizes[size]} bg-canvas type-body !font-medium text-primary shadow-[var(--shadow-float)]`}>
      {/* App icons are small already. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {picture ? <img src={picture} alt="" referrerPolicy="no-referrer" className="size-full object-cover" /> : icon ? <Icon name={icon} /> : letter}
    </span>
  );
}

/** A heading with one quiet fact on the right: "3 of 3". */
export function AppGroup({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5 not-first:mt-2">
      <div className="flex items-baseline justify-between gap-2"><h3 className="type-body text-primary">{title}</h3><span aria-live="polite" className="type-small text-secondary">{note}</span></div>
      {children}
    </section>
  );
}

export type AppResult = { id: string; name: string; maker: string; icon: string };

/** Finds an app by name. Results sit right under the field. */
export function AppSearch({ value, results, busy, note, onChange, onPick }: { value: string; /** Null: nothing was searched yet. */ results: AppResult[] | null; busy: boolean; /** Said instead of results. */ note?: string; onChange: (value: string) => void; onPick: (app: AppResult) => void }) {
  const id = useId();
  return (
    <search className="flex flex-col">
      <Input icon="search" aria-label="Search the App Store" placeholder="Search the App Store" value={value} loading={false} maxLength={60} autoComplete="off" onChange={(event) => onChange(event.target.value)} />
      <div aria-live="polite" aria-busy={busy}>
        {(note ?? results ?? busy) && value.trim().length > 1 && (
          <div id={id} className="mt-2.5 rounded-lg px-5 py-1 shadow-[var(--shadow-hairline)]">
            {note ? <p className="py-3.5 type-small text-secondary">{note}</p>
              : !results ? <p className="flex items-center gap-2 py-3.5 type-small text-secondary"><Spinner size="md" tone="secondary" decorative />Searching the App Store</p>
              : !results.length ? <p className="py-3.5 type-small text-secondary">No app with that name. Try fewer words.</p>
              : (
                <ul>
                  {results.map((app) => (
                    <li key={app.id} className="border-t border-border first:border-t-0">
                      <button type="button" onClick={() => onPick(app)} className="focus-ring group flex min-h-15 w-full items-center gap-3 rounded-xs text-left">
                        <AppTile src={app.icon} />
                        <span className="min-w-0 flex-1"><span className="block truncate type-body text-primary group-hover:underline group-hover:underline-offset-3">{app.name}</span><span className="block truncate type-small text-secondary">{app.maker}</span></span>
                        <span className="text-secondary"><Icon name="plus" /></span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
          </div>
        )}
      </div>
    </search>
  );
}

/** The three apps, with room kept for the ones still missing. */
export function AppList({ apps, needed, onRemove }: { apps: { id: string; name: string; file: string }[]; needed: number; onRemove: (id: string) => void }) {
  return (
    <ul className="rounded-lg bg-surface px-5 py-1">
      {Array.from({ length: needed }, (_, i) => apps[i]).map((app, i) => (
        <li key={app?.id ?? `empty-${i}`} className="flex min-h-15.25 items-center gap-3 border-t border-border first:border-t-0">
          <AppTile file={app?.file} />
          {app ? <span className="min-w-0 flex-1"><span className="block truncate type-body text-primary">{app.name}</span><span className="block type-small text-secondary">You added this</span></span> : <span className="type-body text-secondary">App {i + 1}</span>}
          {app && <button type="button" aria-label={`Remove ${app.name}`} onClick={() => onRemove(app.id)} className="focus-ring -mr-3.5 flex size-11 items-center justify-center rounded-full text-secondary transition-colors duration-(--duration-quick) ease-(--ease-smooth-out) hover:text-primary"><Icon name="close" /></button>}
        </li>
      ))}
    </ul>
  );
}

/** The owner's own product, and which place it takes. */
export function AppPlace({ name, icon, children }: { name: string; icon: string | null; children: ReactNode }) {
  return (
    <div className="flex min-h-17 flex-wrap items-center gap-3 rounded-lg bg-surface px-5 py-3">
      <ProductAvatar name={name} icon={icon} tile />
      <span className="min-w-0 flex-1"><span className="block truncate type-body text-primary">{name}</span><span className="block type-small text-secondary">Place in the picture</span></span>
      <span className="flex gap-1">{children}</span>
    </div>
  );
}

export type ShownApp = { name: string; file?: string; /** The owner's product: its saved icon. */ own?: string | null } | null;

/** The post as it will look: one line, then the picture with four apps. */
export function AppsCard({ line, apps, maxLength, disabled, onLine }: { line: string; apps: ShownApp[]; maxLength: number; /** Nothing to edit until the apps are picked. */ disabled: boolean; onLine: (line: string) => void }) {
  return (
    <div className="flex min-h-93 w-[218px] flex-col gap-4 rounded-card bg-canvas px-3.5 pt-5 pb-3.5 shadow-[inset_0_0_0_1px_var(--border-default)]">
      <textarea aria-label="Your line" value={disabled ? "" : line} placeholder={disabled ? "Your line goes here" : "Write a line"} disabled={disabled} maxLength={maxLength} onChange={(event) => onLine(event.target.value.replace(/\n/g, " "))}
        className="focus-ring field-sizing-content min-h-15.5 w-full resize-none rounded-xs bg-transparent type-lead !leading-[1.3] !font-medium text-ink placeholder:text-secondary" />
      <ul className="grid flex-1 grid-cols-2 place-content-center gap-x-1 gap-y-4 rounded-thumb bg-tile-blue px-4.5">
        {apps.map((app, i) => (
          <li key={i} className="flex min-w-0 flex-col items-center gap-1.5">
            {app && "own" in app ? <ProductAvatar name={app.name} icon={app.own} size="lg" tile /> : <AppTile file={app?.file} size="lg" />}
            <span className="h-4 w-full truncate text-center type-caption text-ink">{app?.name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** What to pick on the left, the post it makes on the right. */
export function AppsLayout({ children, card }: { children: ReactNode; card: ReactNode }) {
  return <div className="flex flex-wrap gap-5"><div className="flex min-w-72 flex-1 flex-col gap-4">{children}</div><div className="w-[218px] shrink-0">{card}</div></div>;
}
