"use server";
import { costLabels, fitIds, isWebAddress, kindLabels, regionLabels, type Fit, type PlaceUse, type UseState } from "@/lib/places";
import { act, UserError } from "@/server/action";
import { newId, one, run } from "@/server/db";
import { getProduct } from "@/server/db/products";
import * as use from "@/server/place-use";
import { placePair, upsertUse } from "@/server/place-use";

export const setUse = async (placeId: string, productId: string, state: UseState) => act(() => use.setUse(placeId, productId, state));
export const saveUseField = async (placeId: string, productId: string, field: use.UseField, value: string) => act(() => use.saveUseField(placeId, productId, field, value));
export const writePost = async (placeId: string, productId: string) => act(() => use.writePost(placeId, productId));

export async function restoreUse(placeId: string, productId: string, before: PlaceUse | null) {
  return act(async () => {
    await placePair(placeId, productId);
    if (!before) return run("DELETE FROM place_use WHERE place_id=? AND product_id=?", [placeId, productId]);
    return run(
      `INSERT OR REPLACE INTO place_use(place_id,product_id,state,posted_at,link,result,text,updated_at) VALUES(?,?,?,?,?,?,?,?)`,
      [placeId, productId, before.state, before.postedAt, before.link, before.result, before.text, Date.now()]);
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
      if (await getProduct(String(productId))) await upsertUse(id, productId, "todo", null);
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
