import { connection } from "next/server";
import { costLabels, fitLabels, kindLabels, regionLabels, type Cost, type Filters, type PlaceKind, type PlaceView, type Region } from "@/lib/places";
import { findPlaces, getPlace, listSkipped, listUses, placeTotals, productFits } from "@/server/db/places";
import { listProducts } from "@/server/db/products";
import { PlacesView } from "./view";

export type Params = Partial<Record<"view" | "q" | "kind" | "region" | "cost" | "open" | "for" | "n", string | string[]>>;
export const pageSize = 60;

const one = (value: string | string[] | undefined) => (typeof value === "string" ? value : "");
const known = <T extends string>(labels: Record<T, string>, value: string) => (Object.hasOwn(labels, value) ? (value as T) : null);

function read(params: Params) {
  const view = one(params.view);
  const filters: Filters = {
    view: (view === "mine" || view === "skip" ? view : "best") as PlaceView, q: one(params.q).slice(0, 100),
    kind: known<PlaceKind>(kindLabels, one(params.kind)), region: known<Region>(regionLabels, one(params.region)), cost: known<Cost>(costLabels, one(params.cost)),
  };
  return { filters, open: one(params.open), productId: one(params.for), pages: Math.min(Math.max(Number(one(params.n)) || 1, 1), 100) };
}

export async function PlacesScreen({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  await connection();
  const { filters, open, productId, pages } = read(params);
  const [found, uses, products, fits, totals, current, skipped] = await Promise.all([
    findPlaces(filters, pages * pageSize), listUses(), listProducts(), productFits(), placeTotals(),
    open ? getPlace(open) : null, filters.view === "skip" ? listSkipped(filters.q) : [],
  ]);
  return <PlacesView filters={filters} pages={pages} {...found} skipped={skipped} totals={totals} uses={uses} current={current} productId={productId}
    fitOptions={Object.entries(fitLabels).map(([value, label]) => ({ value, label }))}
    products={products.map((p) => ({ id: p.id, name: p.name, icon: p.icon, fits: fits.get(p.id) ?? [] }))} />;
}
