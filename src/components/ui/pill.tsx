import type { ReactNode } from "react";

/** An on/off choice in a row of choices. */
export function Pill({ children, pressed, disabled, onClick }: { children: ReactNode; pressed: boolean; disabled?: boolean; onClick?: () => void }) {
  return (
    <button type="button" aria-pressed={pressed} disabled={disabled} onClick={onClick}
      className={`focus-ring inline-flex h-9 shrink-0 items-center rounded-full px-3.5 type-label transition-colors duration-(--duration-quick) ease-(--ease-smooth-out) disabled:pointer-events-none ${pressed ? "bg-primary text-canvas" : "bg-surface text-neutral hover:text-primary disabled:opacity-40"}`}>
      {children}
    </button>
  );
}
