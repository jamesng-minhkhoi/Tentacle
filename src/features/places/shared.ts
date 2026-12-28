import type { PromoProduct, PromoState } from "@/components/shared";
import type { IconName } from "@/components/ui";
import { suits, type Fit, type Place, type PlaceKind, type PlaceUse } from "@/lib/places";

export type Product = PromoProduct & { fits: Fit[] };

const icons: Partial<Record<PlaceKind, IconName>> = {
  launch: "launch", directory: "directory", store: "app-store", x: "x", threads: "threads", "facebook-group": "facebook", "facebook-page": "facebook",
  subreddit: "reddit", youtube: "youtube", chat: "comment", forum: "forum", "github-list": "github", newsletter: "send", press: "article",
};
export const kindIcon = (kind: PlaceKind): IconName => icons[kind] ?? "globe";

export const pairKey = (placeId: string, productId: string) => `${placeId} ${productId}`;
export type Uses = Map<string, PlaceUse>;

export function stateOf(uses: Uses, place: Place, product: Product): PromoState {
  return uses.get(pairKey(place.id, product.id))?.state ?? (suits(place, product.fits) ? "add" : "none");
}

export const posted = (at: number | null) => (at ? new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : null);
