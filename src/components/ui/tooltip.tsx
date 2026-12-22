"use client";
import { Tooltip as T } from "radix-ui";
import type { ReactElement, ReactNode } from "react";

export function TooltipProvider({ children, delayDuration = 300 }: { children: ReactNode; delayDuration?: number }) {
  return <T.Provider delayDuration={delayDuration}>{children}</T.Provider>;
}

export function Tooltip({ label, children }: { label: string; children: ReactElement }) {
  return (
    <T.Root>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content sideOffset={6} className="t-tt z-50 rounded-full bg-primary px-3 py-2 type-label text-canvas">{label}</T.Content>
      </T.Portal>
    </T.Root>
  );
}
