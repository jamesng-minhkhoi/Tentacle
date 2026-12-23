"use client";
import { useOptimistic, useTransition, type ReactNode } from "react";
import { SettingsPanel } from "@/components/shared";
import { Switch, toast } from "@/components/ui";
import { modules } from "@/lib/modules";
import type { Module } from "@/lib/types";
import { switchModule } from "./actions";
import { lost } from "./use-save";

/** One module of a product. Off keeps one quiet line, so it can be found again in the same place. */
export function ModulePanel({ productId, productName, module, on, children }: { productId: string; productName: string; module: Module; on: boolean; children: ReactNode }) {
  const [, start] = useTransition();
  const [shown, setShown] = useOptimistic(on);
  const { name, description, icon } = modules[module];
  const change = (next: boolean, undoable: boolean) => start(async () => {
    setShown(next);
    const result = await switchModule(productId, module, next).catch(() => lost);
    if (!result.ok) return void toast.error(`${name} wasn't switched`, result.error);
    if (undoable) toast.undo({ title: `${name} turned ${next ? "on" : "off"} for ${productName}`, description: next ? "Back, with its keys and data" : "Hidden from this product. Keys and data are kept", onUndo: () => change(!next, false) });
  });
  return (
    <SettingsPanel icon={icon} title={name} description={description} off={!shown} action={<Switch quiet label={name} checked={shown} onCheckedChange={(next) => change(next, true)} />}>
      {children}
    </SettingsPanel>
  );
}
