"use client";
import { AutoSaveField, SettingsRow } from "@/components/shared";
import { toast, type IconName } from "@/components/ui";
import type { ProductDetail } from "@/server/db/products";
import { saveDetail } from "./actions";
import { lost } from "./use-save";

/** A name, a folder or an address. Saves on its own, with Undo. */
export function DetailRow({ productId, detail, icon, name, value, shown, hint, placeholder, maxLength }: {
  productId: string; detail: ProductDetail; icon: IconName; name: string; value: string; /** A shorter way to write the value. */ shown?: string; hint?: string; placeholder?: string; maxLength?: number;
}) {
  const save = async (typed: string) => {
    const result = await saveDetail(productId, detail, typed).catch(() => lost);
    if (!result.ok) return result.error;
    const { before, after } = result.data;
    if (before !== after) toast.undo({ title: after ? `${name} changed` : `${name} cleared`, description: after || undefined, onUndo: () => void saveDetail(productId, detail, before).catch(() => lost).then((r) => { if (!r.ok) toast.error(r.error); }) });
    return null;
  };
  return (
    <SettingsRow icon={icon} name={name} value={shown || value || "Not set"}>
      <AutoSaveField label={name} hint={hint} value={value} placeholder={placeholder} maxLength={maxLength} onSave={save} />
    </SettingsRow>
  );
}
