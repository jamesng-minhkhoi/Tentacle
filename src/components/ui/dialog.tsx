"use client";
import { Dialog as D } from "radix-ui";
import type { ReactElement, ReactNode } from "react";
import { IconButton } from "./button";

export function Dialog({ trigger, title, description, children, footer, open, onOpenChange, size = "md" }: {
  /** A Button or IconButton. Omit when controlling `open` yourself. */
  trigger?: ReactElement;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** `wide` is the 700px dialog on the canvas. */
  size?: "md" | "wide" | "compact";
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <D.Trigger asChild>{trigger}</D.Trigger>}
      <D.Portal>
        <D.Overlay className={`t-modal-scrim fixed inset-0 z-40 ${size === "compact" ? "bg-transparent" : "bg-scrim"}`} />
        <D.Content {...(!description && { "aria-describedby": undefined })}
          className={`t-modal fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-y-auto bg-canvas ${size === "compact" ? "max-w-[380px] gap-3 rounded-card p-4.5 shadow-[var(--shadow-popover)]" : size === "wide" ? "max-w-[700px] gap-5 rounded-dialog p-7 shadow-[var(--shadow-float)]" : "max-w-md gap-6 rounded-lg p-6 shadow-[var(--shadow-float)]"}`}>
          {size === "compact" ? <D.Title className="type-lead !leading-5.5 !font-medium">{title}</D.Title> : <div className={`flex justify-between gap-4 ${size === "wide" ? "items-center" : "items-start"}`}>
            <div className={`flex min-w-0 flex-col gap-2 ${size === "wide" ? "" : "pt-2"}`}>
              <D.Title className="type-heading text-primary">{title}</D.Title>
              {description && <D.Description className="type-body text-secondary">{description}</D.Description>}
            </div>
            <D.Close asChild><IconButton icon="close" label="Close" variant={size === "wide" ? "soft" : "secondary"} /></D.Close>
          </div>}
          {children}
          {footer && <div className={`flex flex-wrap justify-end gap-2 ${size === "compact" ? "[&>button]:!px-5 [&>button]:!text-[14px] [&>button]:!leading-5" : ""}`}>{footer}</div>}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

export function DialogClose({ children }: { children: ReactElement }) {
  return <D.Close asChild>{children}</D.Close>;
}
