import type { ReactNode } from "react";
import { Icon } from "@/components/ui";

/** Something that stops the post, and the buttons that fix it. */
export function FixFirst({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <div role="alert" className="flex gap-2.5 rounded-tile bg-danger-bg px-3.5 py-3 type-small !leading-[1.45] text-primary">
      <span className="pt-px text-danger"><Icon name="warning" size="notice" /></span>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <div><p className="font-medium text-danger">Fix first: {title}</p>{children && <p>{children}</p>}</div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}

/** Advice that never stops anything. `firm` puts it in a box, for when it matters more. */
export function Tip({ children, firm }: { children: ReactNode; firm?: boolean }) {
  return (
    <div className={`flex gap-2 type-small !leading-[1.45] ${firm ? "rounded-tile bg-surface px-3.5 py-3 text-primary" : "text-secondary"}`}>
      <span className="pt-px"><Icon name="tip" size="notice" /></span>
      <p><span className="mr-1.5 font-medium">Tip</span>{children}</p>
    </div>
  );
}

/** Says who can see something, next to a lock. */
export function PrivateNote({ children }: { children: ReactNode }) {
  return <div className="flex gap-2 type-small !leading-[1.5] text-secondary"><span className="pt-px"><Icon name="lock" size="notice" /></span><p>{children}</p></div>;
}
