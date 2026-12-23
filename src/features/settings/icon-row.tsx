"use client";
import { startTransition, useOptimistic, useState, useTransition } from "react";
import { IconPicker, SettingsRow } from "@/components/shared";
import { ProductAvatar, toast } from "@/components/ui";
import { parseIcon, type FoundIcons } from "@/lib/product-icon";
import { pickIcon, uploadIcon } from "./actions";
import { iconNote } from "./labels";
import { lost } from "./use-save";

/** The product's icon. A picture, a symbol or its first letter; each pick saves at once, with Undo. */
export function IconRow({ productId, name, icon, found }: { productId: string; name: string; icon: string | null; found: FoundIcons }) {
  const [shown, show] = useOptimistic(icon);
  // Pictures you added stay to pick from while this page is open.
  const [own, setOwn] = useState<string[]>(icon && parseIcon(icon)?.file ? [icon] : []);
  const [problem, setProblem] = useState<string | null>(null);
  const [adding, startAdding] = useTransition();
  const known = found.pictures.map((p) => p.value);
  const pictures = [...found.pictures, ...own.filter((v) => !known.includes(v)).map((value) => ({ value, label: "Your picture" }))];

  const pick = (value: string | null, before?: string | null) => startTransition(async () => {
    setProblem(null);
    show(value);
    const result = await pickIcon(productId, value).catch(() => lost);
    if (!result.ok) toast.error("Couldn't change the icon", result.error);
    else if (before !== undefined) changed(before);
  });
  const changed = (before: string | null) => toast.undo({ title: `Icon changed for ${name}`, description: "Shown in the sidebar and on Home", onUndo: () => pick(before) });
  const add = (file: File) => startAdding(async () => {
    setProblem(null);
    const form = new FormData();
    form.set("file", file);
    const result = await uploadIcon(productId, form).catch(() => lost);
    if (!result.ok) return setProblem(result.error);
    setOwn((list) => [...list.filter((v) => v !== result.data), result.data]);
    if (result.data !== icon) changed(icon);
  });

  return (
    <SettingsRow icon="image" name="Icon" status={<ProductAvatar name={name} icon={shown} size="sm" />}>
      <IconPicker name={name} value={shown} pictures={pictures} note={iconNote(found, icon !== null)} problem={problem} adding={adding} onPick={(value) => pick(value, icon)} onAdd={add} />
    </SettingsRow>
  );
}
