"use client";
import { Popover as P } from "radix-ui";
import type { ReactElement, ReactNode } from "react";

/** A small panel that opens from a word or a button, for a choice that needs more than a menu row. */
export function Popover({ trigger, label, compact, open, onOpenChange, children }: { trigger: ReactElement; compact?: boolean; label: string; open: boolean; onOpenChange: (open: boolean) => void; children: ReactNode }) {
  return (
    <P.Root open={open} onOpenChange={onOpenChange}>
      <P.Trigger asChild>{trigger}</P.Trigger>
      <P.Portal>
        <P.Content aria-label={label} side={compact ? "bottom" : "top"} align="start" sideOffset={10} collisionPadding={16}
          className={`t-dropdown z-50 flex max-h-[var(--radix-popover-content-available-height)] max-w-[calc(100vw-2rem)] flex-col overflow-y-auto bg-canvas text-primary shadow-[var(--shadow-popover)] outline-none ${compact ? "w-[278px] rounded-md px-3.5 py-3" : "w-100 gap-3 rounded-lg px-4.5 pt-4 pb-2"}`}>
          {children}
        </P.Content>
      </P.Portal>
    </P.Root>
  );
}

/** One choice in a popover: what it is on the left, one quiet fact on the right. */
export function PopoverRow({ children, note, onClick }: { children: ReactNode; note?: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="focus-ring group flex min-h-12 w-full items-center justify-between gap-3 border-t border-chart-grid text-left type-body text-primary first:border-t-0">
      <span className="group-hover:underline group-hover:underline-offset-3">{children}</span>
      {note && <span className="type-small text-secondary">{note}</span>}
    </button>
  );
}
