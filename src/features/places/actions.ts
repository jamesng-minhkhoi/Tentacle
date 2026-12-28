"use server";
import { costLabels, fitIds, isWebAddress, kindLabels, regionLabels, type Fit, type PlaceUse, type UseState } from "@/lib/places";
import { act, UserError } from "@/server/action";
import { newId, one, run } from "@/server/db";
import { getPlace, getUse } from "@/server/db/places";
import { getProduct } from "@/server/db/products";
import { writePlacePost } from "@/server/place-post";

async function pair(placeId: string, productId: string) {
  const [place, product] = await Promise.all([getPlace(String(placeId)), getProduct(String(productId))]);
  if (!place) throw new UserError("This place is no longer here.");
  if (!product) throw new UserError("This product is no longer here.");
  return { place, product };
}

const upsert = (placeId: string, productId: string, state: UseState, postedAt: number | null) => run(
  `INSERT INTO place_use(place_id,product_id,state,posted_at,updated_at) VALUES(?,?,?,?,?)
   ON CONFLICT(place_id,product_id) DO UPDATE SET state=excluded.state, posted_at=excluded.posted_at, updated_at=excluded.updated_at`,
  [placeId, productId, state, postedAt, Date.now()]);

/** Returns what was there before, so Undo can put it back exactly. */
export async function setUse(placeId: string, productId: string, state: UseState) {
  return act(async () => {
    await pair(placeId, productId);
    if (!["todo", "later", "posted"].includes(state)) throw new UserError("Choose a status.");
    const before = await getUse(placeId, productId);
    await upsert(placeId, productId, state, state === "posted" ? before?.postedAt ?? Date.now() : null);
    return before;
  });
}

export async function restoreUse(placeId: string, productId: string, before: PlaceUse | null) {
  return act(async () => {
    await pair(placeId, productId);
    if (!before) return run("DELETE FROM place_use WHERE place_id=? AND product_id=?", [placeId, productId]);
    return run(
      `INSERT OR REPLACE INTO place_use(place_id,product_id,state,posted_at,link,result,text,updated_at) VALUES(?,?,?,?,?,?,?,?)`,
      [placeId, productId, before.state, before.postedAt, before.link, before.result, before.text, Date.now()]);
  });
}

const limits = { text: 6000, link: 2000, result: 500 } as const;

export async function saveUseField(placeId: string, productId: string, field: keyof typeof limits, value: string) {
  return act(async () => {
    await pair(placeId, productId);
    if (!Object.hasOwn(limits, field) || typeof value !== "string" || value.length > limits[field]) throw new UserError("That is too long.");
    const clean = value.trim() || null;
    if (field === "link" && clean && !isWebAddress(clean)) throw new UserError("Paste a full web address, starting with https://.");
    await run(`INSERT INTO place_use(place_id,product_id,state,${field},updated_at) VALUES(?,?,'todo',?,?)
      ON CONFLICT(place_id,product_id) DO UPDATE SET ${field}=excluded.${field}, updated_at=excluded.updated_at`,
      [placeId, productId, clean, Date.now()]);
    return undefined;
  });
}

export async function writePost(placeId: string, productId: string) {
  return act(async () => {
    const { place, product } = await pair(placeId, productId);
    const post = await writePlacePost(product, place);
    await run(`INSERT INTO place_use(place_id,product_id,state,text,updated_at) VALUES(?,?,'todo',?,?)
      ON CONFLICT(place_id,product_id) DO UPDATE SET text=excluded.text, updated_at=excluded.updated_at`, [placeId, productId, post, Date.now()]);
    return post;
  });
}

export type NewPlace = { url: string; name: string; kind: string; region: string; cost: string; productIds: string[] };

export async function addPlace(input: NewPlace) {
  return act(async () => {
    const url = String(input.url).trim();
    if (!isWebAddress(url) || url.length > 2000) throw new UserError("Paste a full web address, starting with https://.");
    const name = String(input.name).trim() || new URL(url).hostname.replace(/^www\./, "");
    if (name.length > 120) throw new UserError("Keep the name under 120 characters.");
    if (!Object.hasOwn(kindLabels, input.kind) || !Object.hasOwn(regionLabels, input.region) || !Object.hasOwn(costLabels, input.cost)) {
      throw new UserError("Choose the kind, language and cost.");
    }
    if (await one("SELECT 1 FROM place WHERE rtrim(url,'/') = rtrim(?,'/') AND removed_at IS NULL", [url])) {
      throw new UserError("That place is already in the list. Search for it.");
    }
    const id = newId();
    await run(`INSERT INTO place(id,name,url,region,kind,cost,barrier,fits,priority,verified,added) VALUES(?,?,?,?,?,?,'low',?,2,'unverified',1)`,
      [id, name, url, input.region, input.kind, input.cost, JSON.stringify(fitIds)]);
    for (const productId of input.productIds.slice(0, 50)) {
      if (await getProduct(String(productId))) await upsert(id, productId, "todo", null);
    }
    return id;
  });
}

export async function removePlace(placeId: string, remove: boolean) {
  return act(async () => {
    if (!await run("UPDATE place SET removed_at=? WHERE id=?", [remove ? Date.now() : null, placeId])) throw new UserError("This place is no longer here.");
    return placeId;
  });
}

export async function saveFits(productId: string, fits: Fit[]) {
  return act(async () => {
    if (!await getProduct(String(productId))) throw new UserError("This product is no longer here.");
    const chosen = fitIds.filter((f) => Array.isArray(fits) && fits.includes(f));
    if (!chosen.length) throw new UserError("Choose at least one.");
    await run("UPDATE product SET fits=? WHERE id=?", [JSON.stringify(chosen), productId]);
    return undefined;
  });
}
