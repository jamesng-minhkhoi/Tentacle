"use client";
import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useState, useTransition } from "react";
import { AddPlaceDialog, EmptyState, FitsDialog, PromoFrame, PromoMore, PromoSkipList, PromoSplit, PromoTable } from "@/components/shared";
import { toast } from "@/components/ui";
import { costLabels, kindLabels, placeMeta, regionLabels, type Filters, type Fit, type Place, type PlaceUse, type UseState } from "@/lib/places";
import { addPlace, restoreUse, saveFits, setUse } from "./actions";
import { PlacePanel } from "./detail";
import { kindIcon, stateOf, pairKey, type Product, type Uses } from "./shared";

type Props = {
  filters: Filters; pages: number; places: Place[]; matches: number; skipped: { id: string; name: string; url: string | null; reason: string }[];
  totals: { places: number; skipped: number }; uses: PlaceUse[]; current: Place | null; productId: string; products: Product[];
  fitOptions: { value: string; label: string }[];
};

function address(filters: Filters, change: Record<string, string | null>) {
  const all = { view: filters.view === "best" ? null : filters.view, q: filters.q, kind: filters.kind, region: filters.region, cost: filters.cost, ...change };
  const query = new URLSearchParams(Object.entries(all).filter((e): e is [string, string] => Boolean(e[1]))).toString();
  return query ? `/places?${query}` : "/places";
}

const options = (labels: Record<string, string>, any: string) => [{ value: "all", label: any }, ...Object.entries(labels).map(([value, label]) => ({ value, label }))];
const count = (n: number) => n.toLocaleString("en-US");

/** Which places are on whose list, changed on screen at once and then saved. */
function useLists(saved: PlaceUse[]) {
  const map: Uses = new Map(saved.map((u) => [pairKey(u.placeId, u.productId), u]));
  const [uses, apply] = useOptimistic(map, (now: Uses, [key, use]: [string, PlaceUse | null]) => {
    const next = new Map(now);
    if (use) next.set(key, use); else next.delete(key);
    return next;
  });
  const [, start] = useTransition();
  const change = (placeId: string, productId: string, state: UseState | null, title: string) => start(async () => {
    const key = pairKey(placeId, productId);
    const before = map.get(key) ?? null;
    const blank = { placeId, productId, postedAt: null, link: null, result: null, text: null };
    apply([key, state ? { ...blank, ...before, state, postedAt: state === "posted" ? Date.now() : null } : null]);
    const done = state ? await setUse(placeId, productId, state) : await restoreUse(placeId, productId, null);
    if (!done.ok) return void toast.error(done.error);
    toast.undo({ title, onUndo: () => start(async () => { apply([key, before]); await restoreUse(placeId, productId, before); }) });
  });
  return { uses, change };
}

/** Typing shows at once; the list follows when you stop. */
function useSearch(filters: Filters, go: (change: Record<string, string | null>) => void) {
  const [typed, setTyped] = useState(filters.q);
  useEffect(() => {
    if (typed === filters.q) return;
    const timer = setTimeout(() => go({ q: typed, n: null }), 300);
    return () => clearTimeout(timer);
  }, [typed, filters.q, go]);
  return [typed, setTyped] as const;
}

function filterList(filters: Filters, pick: (key: "kind" | "region" | "cost") => (value: string) => void) {
  return ([["kind", "Any kind", kindLabels], ["region", "Any language", regionLabels], ["cost", "Any cost", costLabels]] as const)
    .map(([key, any, labels]) => ({ label: any, value: filters[key] ?? "all", options: options(labels, any), onChange: pick(key) }));
}

function footnote({ filters, matches, totals, current }: Props) {
  if (current) return undefined;
  if (filters.view === "skip") return `${totals.skipped} places not worth your time`;
  return `${count(matches)} ${matches === 1 ? "place" : "places"}${filters.view === "mine" ? " on your lists" : ""}`;
}

function Nothing({ filters }: { filters: Filters }) {
  const bare = filters.view === "mine" && !filters.q;
  return <EmptyState title={bare ? "Nothing on your lists yet" : "No place matches"}
    description={bare ? "Press + beside a place to add it to a product’s list." : "Try other words, or add it yourself."} />;
}

const said = { todo: "added to", later: "set to later for", posted: "marked posted for" };

export function PlacesView(props: Props) {
  const { filters, pages, places, matches, skipped, totals, current, products, fitOptions } = props;
  const router = useRouter();
  const go = (change: Record<string, string | null>) => router.replace(address(filters, change), { scroll: false });
  const [search, setSearch] = useSearch(filters, go);
  const { uses, change } = useLists(props.uses);
  const [fitsFor, setFitsFor] = useState<Product | null>(null);

  const open = (placeId: string | null, productId: string | null = null) =>
    router.push(address(filters, { open: placeId, for: productId, n: pages > 1 ? String(pages) : null }), { scroll: false });
  const setState = (place: Place, product: Product, state: UseState) => change(place.id, product.id, state, `${place.name} ${said[state]} ${product.name}`);
  const rows = places.map((p) => ({ id: p.id, name: p.name, meta: placeMeta(p), icon: kindIcon(p.kind), cells: products.map((x) => stateOf(uses, p, x)) }));
  const pick = (key: "kind" | "region" | "cost") => (value: string) => go({ [key]: value === "all" ? null : value, n: null, open: null });
  const skip = filters.view === "skip";

  const keepFits = async (product: Product, values: string[]) => {
    setFitsFor(null);
    const done = await saveFits(product.id, values as Fit[]);
    if (!done.ok) return toast.error(done.error);
    toast.undo({ title: `${product.name} updated`, onUndo: () => void saveFits(product.id, product.fits) });
  };

  return <PromoFrame search={search} onSearch={setSearch} searchLabel={skip ? "Search places to skip" : `Search ${count(totals.places)} places`}
    views={([["Best first", "best"], ["My lists", "mine"], ["Skip", "skip"]] as const).map(([label, view]) => ({
      label, href: view === "best" ? "/places" : `/places?view=${view}`, current: filters.view === view,
    }))}
    filters={skip || current ? [] : filterList(filters, pick)}
    legend hideOnPhone={Boolean(current)} note={footnote(props)}
    action={<AddPlaceDialog products={products} kinds={Object.entries(kindLabels).map(([value, label]) => ({ value, label }))}
      regions={Object.entries(regionLabels).map(([value, label]) => ({ value, label }))} costs={Object.entries(costLabels).map(([value, label]) => ({ value, label }))}
      onAdd={async (draft) => { const done = await addPlace(draft); if (!done.ok) return done.error; open(done.data); return null; }} />}>
    {skip ? <PromoSkipList rows={skipped} /> : current ? (
      <PromoSplit rows={rows} current={current.id} onOpen={(id) => open(id)}>
        <PlacePanel place={current} products={products} uses={uses} productId={props.productId} onProduct={(id) => open(current.id, id)} onClose={() => open(null)}
          onState={(product, state) => setState(current, product, state)}
          onTakeOff={(product) => change(current.id, product.id, null, `${current.name} taken off ${product.name}’s list`)} />
      </PromoSplit>
    ) : rows.length === 0 ? <Nothing filters={filters} /> : <>
      <PromoTable products={products} rows={rows} onOpen={(id) => open(id)} onProduct={(i) => setFitsFor(products[i])}
        onCell={(id, i, state) => { const place = places.find((p) => p.id === id); if (!place) return; if (state === "add") setState(place, products[i], "todo"); else open(id, products[i].id); }} />
      {matches > places.length && <PromoMore onClick={() => go({ n: String(pages + 1) })} />}
    </>}
    {fitsFor && <FitsDialog key={fitsFor.id} product={fitsFor.name} options={fitOptions} chosen={fitsFor.fits} onClose={() => setFitsFor(null)}
      onSave={(values) => void keepFits(fitsFor, values)} />}
  </PromoFrame>;
}
