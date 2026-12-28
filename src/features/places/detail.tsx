"use client";
import { useState } from "react";
import { PromoDetail, PromoOthers, PromoPost } from "@/components/shared";
import { toast } from "@/components/ui";
import { checkedLabels, costLabels, placeMeta, suits, type Place, type UseState } from "@/lib/places";
import { removePlace, saveUseField, writePost } from "./actions";
import { kindIcon, posted, stateOf, pairKey, type Product, type Uses } from "./shared";

type Props = {
  place: Place; products: Product[]; uses: Uses; productId: string; onProduct: (id: string) => void; onClose: () => void;
  onState: (product: Product, state: UseState) => void; onTakeOff: (product: Product) => void;
};

/** The product whose post is shown: the chosen one, else one that has this place, else one it suits. */
function shown({ place, products, uses, productId }: Props) {
  return products.find((p) => p.id === productId) ?? products.find((p) => uses.has(pairKey(place.id, p.id)))
    ?? products.find((p) => suits(place, p.fits)) ?? products[0];
}

const facts = (p: Place): [string, string | null][] => [
  ["Audience", p.audience], ["Getting in", p.requirements], ["What works", p.bestFormat], ["Watch out", p.rules], ["Cost", costLabels[p.cost]],
  ["Checked", [checkedLabels[p.verified], p.checked].filter(Boolean).join(" · ")],
];

export function PlacePanel(props: Props) {
  const { place, products, uses, onProduct, onClose, onState, onTakeOff } = props;
  const [writing, setWriting] = useState("");
  const product = shown(props);
  const use = product && uses.get(pairKey(place.id, product.id));

  const save = async (field: "text" | "link" | "result", value: string, productId: string) => {
    const done = await saveUseField(place.id, productId, field, value);
    return done.ok ? null : done.error;
  };
  const write = async (target: Product) => {
    const before = uses.get(pairKey(place.id, target.id))?.text ?? "";
    setWriting(target.id);
    const done = await writePost(place.id, target.id);
    setWriting("");
    if (!done.ok) return toast.error(done.error);
    if (before) toast.undo({ title: "Post rewritten", onUndo: () => void save("text", before, target.id) });
  };
  const copy = async (text: string) => {
    try { await navigator.clipboard.writeText(text); toast.success("Copied"); } catch { toast.error("Couldn’t copy. Select the words and copy them."); }
  };
  const remove = async () => {
    const done = await removePlace(place.id, true);
    if (!done.ok) return toast.error(done.error);
    onClose();
    toast.undo({ title: `${place.name} deleted`, onUndo: () => void removePlace(place.id, false) });
  };

  return <>
    <PromoDetail icon={kindIcon(place.kind)} name={place.name} meta={placeMeta(place)} facts={facts(place)} href={place.submitUrl ?? place.url}
      onClose={onClose} onRemove={() => void remove()} />
    {product && <PromoPost key={pairKey(place.id, product.id)} product={product} state={stateOf(uses, place, product)} text={use?.text ?? ""}
      postedOn={posted(use?.postedAt ?? null)} link={use?.link ?? ""} result={use?.result ?? ""} writing={writing === product.id}
      onText={(value) => void save("text", value, product.id).then((wrong) => { if (wrong) toast.error(wrong); })}
      onWrite={() => void write(product)} onCopy={(value) => void copy(value)} onState={(state) => onState(product, state)}
      onRemove={() => onTakeOff(product)} onField={(field, value) => save(field, value, product.id)} />}
    <PromoOthers onPick={onProduct} onAdd={(id) => { const p = products.find((x) => x.id === id); if (p) onState(p, "todo"); }}
      rows={products.filter((p) => p.id !== product?.id).map((p) => {
        const state = uses.get(pairKey(place.id, p.id))?.state;
        const fits = suits(place, p.fits);
        return { product: p, listed: Boolean(state), fits, status: state ? { todo: "To do", later: "Later", posted: "Posted" }[state] : fits ? "Not on the list" : "Does not fit" };
      })} />
  </>;
}
