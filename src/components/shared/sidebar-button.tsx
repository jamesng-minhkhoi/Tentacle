import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui";

/** A quiet action in the sidebar, the size of a navigation row. */
export function SidebarButton({ icon, children, onClick }: { icon: IconName; children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className="focus-ring flex h-9 shrink-0 items-center gap-2.5 rounded-full px-3 type-body text-secondary transition-colors duration-(--duration-quick) ease-(--ease-smooth-out) hover:text-primary">
      <span className="flex w-7 justify-center"><Icon name={icon} /></span>{children}
    </button>
  );
}
