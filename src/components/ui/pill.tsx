import type { ReactNode } from "react";
import { Icon, type IconName } from "./icon";

/** An on/off choice in a row of choices. */
export function Pill({ children, pressed, icon, tone = "surface", disabled, onClick }: { children: ReactNode; pressed: boolean; /** Says more than the words, such as a warning. */ icon?: IconName; /** `canvas` on a grey panel. */ tone?: "surface" | "canvas"; disabled?: boolean; onClick?: () => void }) {
  return (
    <button type="button" aria-pressed={pressed} disabled={disabled} onClick={onClick}
      className={`focus-ring inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 type-label transition-colors duration-(--duration-quick) ease-(--ease-smooth-out) disabled:pointer-events-none ${pressed ? "bg-primary text-canvas" : `${tone === "canvas" ? "bg-canvas" : "bg-surface"} text-neutral hover:text-primary disabled:opacity-40`}`}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}
