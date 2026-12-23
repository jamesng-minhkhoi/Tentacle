import type { ReactNode } from "react";
import { Link, PostThumb } from "@/components/ui";
import type { MediaItem } from "@/lib/types";
import { ThreadMark } from "./thread-editor";

const time = "w-12 shrink-0 type-small text-secondary";

export function QueueList({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2.5">{children}</div>;
}

/** One day of the queue. */
export function QueueDay({ name, date, children }: { name: string; date?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <h2 className="pt-1 type-body">{date ? <>{name}, <span className="text-secondary">{date}</span></> : name}</h2>
      <ul className="flex flex-col gap-2.5">{children}</ul>
    </section>
  );
}

/** One post at its time. The card opens the post; `action` stays separate from it. */
export function QueueRow({ at, href, media, text, parts = 1, title, detail, problem, status, action }: {
  at: string; href: string; media?: MediaItem; text: string; /** More than one: a thread, shown by its mark. */ parts?: number; title: string; detail: string; problem?: string; status: ReactNode; action?: ReactNode;
}) {
  return (
    <li className="flex items-center gap-4">
      <span className={time}>{at}</span>
      <div className="relative flex min-w-0 flex-1 items-center gap-3.5 rounded-row bg-canvas py-2.5 pr-4 pl-2.5 shadow-[var(--shadow-hairline)]">
        {parts > 1 ? <ThreadMark parts={parts} /> : <PostThumb media={media} text={text} size="row" />}
        <div className="min-w-0 flex-1">
          <Link href={href} unstyled className="line-clamp-2 type-body !leading-[1.4] break-words text-primary outline-none after:absolute after:inset-0 after:rounded-row focus-visible:after:outline-2 focus-visible:after:outline-solid focus-visible:after:outline-focus">{title}</Link>
          <p className="mt-1 truncate type-caption text-secondary">{detail}</p>
          {problem && <p className="mt-1 type-caption break-words text-danger">{problem}</p>}
        </div>
        {status}
        {action && <div className="relative">{action}</div>}
      </div>
    </li>
  );
}

export function FreeSlot({ at, href }: { at: string; href: string }) {
  return (
    <li className="flex items-center gap-4">
      <span className={time}>{at}</span>
      <Link href={href} unstyled aria-label={`Free slot at ${at}. Write a post for it`}
        className="focus-ring flex h-13 flex-1 items-center justify-center rounded-full border border-dashed border-[var(--border-dashed)] bg-canvas type-label text-secondary transition-colors duration-(--duration-quick) ease-(--ease-smooth-out) hover:bg-surface">
        Free slot
      </Link>
    </li>
  );
}
