"use client";
import { createContext, useContext, useId, useMemo, useState, type ReactNode } from "react";
import { Icon, Notice, type IconName } from "@/components/ui";

const OpenRow = createContext<{ open: string | null; setOpen: (name: string | null) => void }>({ open: null, setOpen: () => undefined });

/** Settings panels under each other. One row is open at a time; `openAt` names the one to start with. */
export function SettingsList({ openAt = null, children }: { openAt?: string | null; children: ReactNode }) {
  const [open, setOpen] = useState(openAt);
  const value = useMemo(() => ({ open, setOpen }), [open]);
  return <OpenRow value={value}><div className="flex w-full max-w-[720px] flex-col gap-3">{children}</div></OpenRow>;
}

/** For a form inside a row: folds the row away once everything is saved. */
export function useCloseRow() {
  const { setOpen } = useContext(OpenRow);
  return () => setOpen(null);
}

/** Room for focus rings and hairlines, which the reveal would cut off. */
const Reveal = ({ open, children }: { open: boolean; children: ReactNode }) => <div className="-mx-2"><Notice open={open}><div className="px-2">{children}</div></Notice></div>;

/** One group of settings. With `off`, only its first line stays, and the order never changes. */
export function SettingsPanel({ icon, title, description, action, off = false, children }: {
  icon?: IconName; title?: string; description?: string; /** A switch or a status, on the right. */ action?: ReactNode; off?: boolean; children?: ReactNode;
}) {
  return (
    <section className={`rounded-lg bg-surface px-6 py-1 ${title ? "" : "not-last:mb-4"}`}>
      {title && (
        <div className="flex items-center gap-3 py-3.5">
          {icon && <span className="flex w-5 shrink-0 justify-center text-secondary"><Icon name={icon} size="lg" /></span>}
          <div className="min-w-0 flex-1">
            <h2 className={`type-subheading !leading-[1.45] ${off ? "text-secondary" : "text-primary"}`}>{title}</h2>
            {description && <p className="type-small !leading-[1.45] text-secondary">{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children && <Reveal open={!off}><ul className={`*:border-border ${title ? "*:border-t" : "*:not-first:border-t"}`}>{children}</ul></Reveal>}
    </section>
  );
}

const line = "flex min-h-12 w-full items-center gap-3 py-2 text-left type-body text-primary";

function Line({ icon, name, value, status }: { icon: IconName; name: string; value?: string; status?: ReactNode }) {
  return (
    <>
      <span className="flex w-5 shrink-0 justify-center text-secondary"><Icon name={icon} /></span>
      <span className="shrink-0">{name}</span>
      <span className="min-w-0 flex-1 truncate text-right type-small !leading-[1.45] text-secondary">{value}</span>
      {status}
    </>
  );
}

/** Shows the current value. With something inside, it opens to change it. */
export function SettingsRow({ icon, name, value, status, children }: { icon: IconName; name: string; value?: string; status?: ReactNode; children?: ReactNode }) {
  const { open: current, setOpen } = useContext(OpenRow);
  const id = useId();
  const open = current === name;
  if (!children) return <li className={line}><Line icon={icon} name={name} value={value} status={status} /></li>;
  return (
    <li>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(open ? null : name)} className={`focus-ring rounded-xs ${line}`}>
        <Line icon={icon} name={name} value={value} status={status} />
        <span className={`flex shrink-0 text-secondary transition-transform duration-(--duration-fast) ease-(--ease-smooth-out) motion-reduce:transition-none ${open ? "rotate-180" : ""}`}><Icon name="chevron-down" /></span>
      </button>
      <div id={id}><Reveal open={open}><div className="flex flex-col items-stretch gap-4 pt-1 pb-5">{children}</div></Reveal></div>
    </li>
  );
}
