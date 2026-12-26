import type { ReactNode } from "react";
import { Icon } from "@/components/ui";

/** Table of subreddits inside Reddit's "Where to post" card. */
export function PlaceTable({ children }: { children: ReactNode }) {
  return (
    <div className="mt-1 overflow-x-auto">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-border type-caption text-secondary">
            <th scope="col" className="py-2 pr-3 font-normal">Subreddit</th>
            <th scope="col" className="py-2 pr-3 font-normal whitespace-nowrap">A good score</th>
            <th scope="col" className="py-2 pr-7 font-normal whitespace-nowrap">Posts removed</th>
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function PlaceRow({ name, goodScore, removedPct, onRemove }: {
  name: string; goodScore: number | null; removedPct: number | null; onRemove: () => void;
}) {
  const danger = removedPct !== null && removedPct >= 50;
  return (
    <tr className="group border-b border-border last:border-b-0">
      <td className="py-2.75 pr-3 type-compact text-primary">{name}</td>
      {goodScore === null || removedPct === null ? (
        <td colSpan={2} className="relative py-2.75 pr-8 type-caption text-secondary">
          Not studied
          <button type="button" aria-label={`Remove: ${name}`} onClick={onRemove}
            className="focus-ring absolute top-1/2 right-0 flex size-7 -translate-y-1/2 items-center justify-center rounded-full bg-canvas text-secondary opacity-0 shadow-[var(--shadow-hairline)] transition-opacity duration-(--duration-quick) ease-(--ease-smooth-out) group-hover:opacity-100 hover:text-primary focus-visible:opacity-100">
            <Icon name="close" size="sm" />
          </button>
        </td>
      ) : (
        <>
          <td className="py-2.75 pr-3 type-compact text-primary tabular-nums">{goodScore}</td>
          <td className={`relative py-2.75 pr-8 type-compact tabular-nums ${danger ? "text-danger" : "text-primary"}`}>
            {`${removedPct}%`}
            <button type="button" aria-label={`Remove: ${name}`} onClick={onRemove}
              className="focus-ring absolute top-1/2 right-0 flex size-7 -translate-y-1/2 items-center justify-center rounded-full bg-canvas text-secondary opacity-0 shadow-[var(--shadow-hairline)] transition-opacity duration-(--duration-quick) ease-(--ease-smooth-out) group-hover:opacity-100 hover:text-primary focus-visible:opacity-100">
              <Icon name="close" size="sm" />
            </button>
          </td>
        </>
      )}
    </tr>
  );
}
