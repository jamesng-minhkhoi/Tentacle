import type { ReactNode } from "react";
import { Icon } from "@/components/ui";

/** What to improve, most useful first. Rows sit inside a chart panel. */
export function FixRows({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-chart-grid">{children}</ul>;
}

export function FixRow({ title, reason, action }: { title: string; reason: string; action?: ReactNode }) {
  return (
    <li className="flex items-center gap-3 py-[9px] first:pt-0">
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 type-small !leading-[1.4] text-primary">{title}</p>
        <p className="type-caption text-secondary">{reason}</p>
      </div>
      {action}
    </li>
  );
}

const marks = {
  good: { icon: "tick", ink: "text-success", say: "Good" },
  bad: { icon: "exclamation", ink: "text-danger", say: "Needs work" },
  unknown: { icon: "circle", ink: "text-secondary", say: "Not known yet" },
} as const;

/** One thing that was checked, and what was found. */
export function CheckRow({ state, title, meta, action }: { state: keyof typeof marks; title: string; meta: string; action?: ReactNode }) {
  const { icon, ink, say } = marks[state];
  return (
    <li className="flex items-start gap-2.5">
      <span className={`shrink-0 pt-0.5 ${ink}`}><Icon name={icon} size="sm" /><span className="sr-only">{say}</span></span>
      <div className="min-w-0 flex-1">
        <p className="type-small !leading-[1.4] text-primary">{title}</p>
        <p className="type-caption text-secondary">{meta}</p>
      </div>
      {action}
    </li>
  );
}
