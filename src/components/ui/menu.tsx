"use client";
import { DropdownMenu as M } from "radix-ui";
import type { ReactElement } from "react";
import { cn } from "./cn";
import { Spinner } from "./display";
import { Icon, type IconName } from "./icon";
import { IconSwap } from "./motion-primitives";
import { optionRow, popoverSurface } from "./surfaces";

export type MenuItem = {
  label: string;
  icon?: IconName;
  onSelect: () => void;
  disabled?: boolean;
  danger?: boolean;
  loading?: boolean;
};

export function Menu({
  trigger,
  items,
  emptyText = "No items",
}: {
  trigger: ReactElement;
  items: MenuItem[];
  emptyText?: string;
}) {
  return (
    <M.Root>
      <M.Trigger asChild>{trigger}</M.Trigger>
      <M.Portal>
        <M.Content align="end" sideOffset={6} className={cn(popoverSurface, "min-w-44 max-w-(--radix-dropdown-menu-content-available-width) max-h-(--radix-dropdown-menu-content-available-height) overflow-y-auto")}>
          {items.length === 0 ? (
            <div className="px-3 py-2.5 text-center type-small text-secondary">{emptyText}</div>
          ) : (
            items.map((item) => (
              <M.Item
                key={item.label}
                disabled={item.disabled || item.loading}
                aria-busy={item.loading || undefined}
                onSelect={item.onSelect}
                className={cn(optionRow, "h-auto min-h-10 gap-2.5 py-2 wrap-anywhere", item.danger && "text-danger")}
              >
                <IconSwap
                  active={Boolean(item.loading)}
                  idle={item.icon ? <Icon name={item.icon} /> : undefined}
                  activeNode={<Spinner size="md" tone="current" decorative />}
                />
                {item.label}
              </M.Item>
            ))
          )}
        </M.Content>
      </M.Portal>
    </M.Root>
  );
}
