"use client";
import { useId, type ReactNode } from "react";
import { Icon, Notice, ProductAvatar, Spinner, Text } from "@/components/ui";
import { letterIcon, symbolIcon, symbolIds, symbols, type IconChoice } from "@/lib/product-icon";

function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return <div role="group" aria-labelledby={id} className="flex flex-col items-start gap-2"><span id={id} className="type-small !font-medium text-primary">{title}</span>{children}</div>;
}

/** Pictures, then the first letter and the symbols. Picking one is the save. */
export function IconPicker({ name, value, pictures, note, problem, adding = false, onPick, onAdd }: {
  /** The product, for its first letter. */ name: string; /** Null shows the letter. */ value: string | null; pictures: IconChoice[]; note: string;
  problem?: string | null; adding?: boolean; onPick: (value: string) => void; onAdd: (file: File) => void;
}) {
  const file = useId();
  const choice = (option: IconChoice, size: "choice" | "lg") => {
    const on = option.value === (value ?? letterIcon);
    return (
      <button key={option.value} type="button" aria-label={option.label} title={option.label} aria-pressed={on} onClick={() => { if (!on) onPick(option.value); }}
        className={`focus-ring flex rounded-[var(--product-icon-radius)] ${on ? "ring-2 ring-primary ring-offset-2 ring-offset-surface" : ""}`}>
        <ProductAvatar name={name} icon={option.value} size={size} />
      </button>
    );
  };
  return (
    <div className="flex flex-col gap-5">
      <Group title="Pictures">
        <div className="flex flex-wrap gap-3">
          {pictures.map((p) => choice(p, "lg"))}
          <input id={file} type="file" hidden accept="image/*" aria-label="Picture file" onChange={(event) => {
            const picked = event.target.files?.[0];
            event.target.value = "";
            if (picked) onAdd(picked);
          }} />
          <button type="button" aria-label="Add a picture" title="Add a picture" aria-busy={adding} disabled={adding} onClick={() => document.getElementById(file)?.click()}
            className="focus-ring flex size-14 items-center justify-center rounded-[var(--product-icon-radius)] border border-dashed border-dashed-button bg-canvas text-primary">
            {adding ? <Spinner /> : <Icon name="plus" />}
          </button>
        </div>
        <div>
          <Text variant="small" tone="secondary">{note}</Text>
          <Notice open={Boolean(problem)}><div role="alert" className="pt-2"><Text variant="small" tone="danger">{problem ?? ""}</Text></div></Notice>
        </div>
      </Group>
      <Group title="Symbols">
        <div className="flex max-w-[408px] flex-wrap gap-2">
          {choice({ value: letterIcon, label: "First letter" }, "choice")}
          {symbolIds.map((id) => choice({ value: symbolIcon(id), label: symbols[id] }, "choice"))}
        </div>
      </Group>
    </div>
  );
}
