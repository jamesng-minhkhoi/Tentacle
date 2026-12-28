import "server-only";
import { isWebAddress, type UseState } from "@/lib/places";
import { UserError } from "./action";
import { run } from "./db";
import { getPlace, getUse } from "./db/places";
import { getProduct } from "./db/products";
import { writePlacePost } from "./place-post";

/** Where one product stands with one place. The Places screen and the `tentacle` command both come through here. */
export async function placePair(placeId: string, productId: string) {
  const [place, product] = await Promise.all([getPlace(String(placeId)), getProduct(String(productId))]);
  if (!place) throw new UserError("This place is no longer here.");
  if (!product) throw new UserError("This product is no longer here.");
  return { place, product };
}

export const upsertUse = (placeId: string, productId: string, state: UseState, postedAt: number | null) => run(
  `INSERT INTO place_use(place_id,product_id,state,posted_at,updated_at) VALUES(?,?,?,?,?)
   ON CONFLICT(place_id,product_id) DO UPDATE SET state=excluded.state, posted_at=excluded.posted_at, updated_at=excluded.updated_at`,
  [placeId, productId, state, postedAt, Date.now()]);

/** Returns what was there before, so Undo can put it back exactly. */
export async function setUse(placeId: string, productId: string, state: UseState) {
  await placePair(placeId, productId);
  if (!["todo", "later", "posted"].includes(state)) throw new UserError("Choose a status.");
  const before = await getUse(placeId, productId);
  await upsertUse(placeId, productId, state, state === "posted" ? before?.postedAt ?? Date.now() : null);
  return before;
}

const limits = { text: 6000, link: 2000, result: 500 } as const;
export type UseField = keyof typeof limits;

export async function saveUseField(placeId: string, productId: string, field: UseField, value: string) {
  await placePair(placeId, productId);
  if (!Object.hasOwn(limits, field) || typeof value !== "string" || value.length > limits[field]) throw new UserError("That is too long.");
  const clean = value.trim() || null;
  if (field === "link" && clean && !isWebAddress(clean)) throw new UserError("Paste a full web address, starting with https://.");
  await run(`INSERT INTO place_use(place_id,product_id,state,${field},updated_at) VALUES(?,?,'todo',?,?)
    ON CONFLICT(place_id,product_id) DO UPDATE SET ${field}=excluded.${field}, updated_at=excluded.updated_at`,
    [placeId, productId, clean, Date.now()]);
  return undefined;
}

export async function writePost(placeId: string, productId: string) {
  const { place, product } = await placePair(placeId, productId);
  const post = await writePlacePost(product, place);
  await run(`INSERT INTO place_use(place_id,product_id,state,text,updated_at) VALUES(?,?,'todo',?,?)
    ON CONFLICT(place_id,product_id) DO UPDATE SET text=excluded.text, updated_at=excluded.updated_at`, [placeId, productId, post, Date.now()]);
  return post;
}
