"use client";
import { Dialog as D } from "radix-ui";
import type { ReactElement, ReactNode } from "react";
import { IconButton } from "./button";

export function Dialog({ trigger, title, description, children, footer, open, onOpenChange }: {
  /** A Button or IconButton. Omit when controlling `open` yourself. */
  trigger?: ReactElement;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <D.Trigger asChild>{trigger}</D.Trigger>}
      <D.Portal>
        <D.Overlay className="t-modal-scrim fixed inset-0 z-40 bg-scrim" />
        <D.Content {...(!description && { "aria-describedby": undefined })}
          className="t-modal fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-6 overflow-y-auto rounded-lg bg-canvas p-6 shadow-[var(--shadow-float)]">
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 flex-col gap-2 pt-2">
              <D.Title className="type-heading text-primary">{title}</D.Title>
              {description && <D.Description className="type-body text-secondary">{description}</D.Description>}
            </div>
            <D.Close asChild><IconButton icon="close" label="Close" /></D.Close>
          </div>
          {children}
          {footer && <div className="flex flex-wrap justify-end gap-2">{footer}</div>}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

export function DialogClose({ children }: { children: ReactElement }) {
  return <D.Close asChild>{children}</D.Close>;
}
