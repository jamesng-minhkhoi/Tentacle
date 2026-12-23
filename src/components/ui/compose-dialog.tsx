"use client";
import { Dialog as D } from "radix-ui";
import type { ReactNode } from "react";
import { Icon } from "./icon";

const places = {
  compose: "top-[max(1rem,calc(50dvh-314px))] max-h-[calc(100dvh-max(1rem,50dvh-314px)-1rem)] max-w-[980px]",
  write: "top-1/2 max-h-[calc(100dvh-2rem)] max-w-[680px] -translate-y-1/2",
  result: "top-1/2 max-h-[calc(100dvh-2rem)] max-w-[640px] -translate-y-1/2",
  post: "top-1/2 max-h-[calc(100dvh-2rem)] max-w-[720px] -translate-y-1/2",
};

/** A preview on the left, words on the right. `write` is 680px without a preview, `result` 640px, `post` 720px. */
export function ComposeDialog({ title, open, onOpenChange, preview, actions, size = "compose", children }: {
  title: string; open: boolean; onOpenChange: (open: boolean) => void; preview?: ReactNode; size?: keyof typeof places; /** Sits beside the close button. */ actions?: ReactNode; children: ReactNode;
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="t-modal-scrim fixed inset-0 z-40 bg-scrim" />
        <D.Content aria-describedby={undefined}
          // A click on the Undo toast is not a click outside.
          onInteractOutside={(event) => { if (event.target instanceof Element && event.target.closest("[data-sonner-toaster]")) event.preventDefault(); }}
          className={`t-modal fixed left-1/2 z-50 w-[calc(100%-2rem)] -translate-x-1/2 overflow-y-auto rounded-dialog bg-canvas p-7 text-primary ${places[size]}`}>
          <div className="flex flex-col items-center gap-7 md:flex-row md:items-stretch">
            {preview}
            <div className="flex w-full min-w-0 flex-1 flex-col gap-5">
              <div className="flex items-center justify-between gap-2">
                <D.Title className="mr-auto type-heading">{title}</D.Title>
                {actions}
                <D.Close aria-label="Close" className="focus-ring flex size-11 items-center justify-center rounded-full bg-surface transition-colors duration-(--duration-quick) ease-(--ease-smooth-out) hover:bg-muted">
                  <Icon name="close" />
                </D.Close>
              </div>
              {children}
            </div>
          </div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
