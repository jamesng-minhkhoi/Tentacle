import type { ReactNode } from "react";

/** Charts sit 12 apart and slightly closer to the page header than other content. */
export function Dashboard({ children }: { children: ReactNode }) {
  return <div className="@container -mt-2 flex flex-col gap-3">{children}</div>;
}

const splits = {
  /** The small numbers on top. */
  stats: "grid-cols-2 @3xl:grid-cols-4",
  "stats-pair": "grid-cols-2",
  /** Every big card: two equal columns. An odd one out at the end takes both. */
  cards: "@2xl:grid-cols-2 @2xl:*:last:odd:col-span-2",
};

export function DashboardRow({ children, split }: { children: ReactNode; split: keyof typeof splits }) {
  return <div className={`grid gap-3 ${splits[split]}`}>{children}</div>;
}

export function ChartPanel({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg bg-canvas px-4.5 py-4 shadow-[var(--shadow-hairline)]">
      <div>
        <h2 className="type-body text-primary">{title}</h2>
        {note && <p className="mt-0.5 type-caption text-secondary">{note}</p>}
      </div>
      {children}
    </section>
  );
}

/** Keeps a chart's place while there is nothing to draw. */
export function ChartEmpty({ children }: { children: ReactNode }) {
  return <p className="flex min-h-24 grow items-center justify-center px-4 text-center type-caption text-secondary"><span>{children}</span></p>;
}
