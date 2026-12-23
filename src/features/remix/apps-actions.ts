"use server";
import { appsNeeded, maxAppLine, places, type FoundApp, type FourApps, type PickedApp } from "@/lib/four-apps";
import type { Result } from "@/lib/types";
import { act, UserError } from "@/server/action";
import { getProduct } from "@/server/db/products";
import { makeApps, pickApp, saveApps, searchApps } from "@/server/four-apps";

const text = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : "");
/** Only names the media folder makes itself, so an address can't point anywhere else. */
const isIconFile = (file: string) => /^[\w-]+\.(png|jpg|webp)$/.test(file);

function readApps(apps: FourApps): FourApps {
  const picks = (Array.isArray(apps.picks) ? apps.picks : []).slice(0, appsNeeded).map((p) => ({ id: text(p.id, 40), name: text(p.name, 30), file: text(p.file, 100) }));
  if (picks.some((p) => !p.id || !p.name || !isIconFile(p.file))) throw new UserError("One of the apps can't be used. Remove it and add it again.");
  return { picks, place: places.find((p) => p === apps.place) ?? 3, line: text(apps.line, maxAppLine) };
}

async function mustGetProduct(id: unknown) {
  const product = typeof id === "string" ? await getProduct(id) : null;
  if (!product) throw new UserError("This product no longer exists.");
  return product;
}

export async function findApps(words: string): Promise<Result<FoundApp[]>> {
  return act(() => searchApps(text(words, 60)));
}

export async function addApp(app: Pick<FoundApp, "id" | "name" | "icon">): Promise<Result<PickedApp>> {
  return act(() => pickApp({ id: text(app.id, 40), name: text(app.name, 100), icon: text(app.icon, 500) }));
}

/** Remembers the picks, so the next post starts from them. */
export async function keepApps(productId: string, apps: FourApps): Promise<Result> {
  return act(async () => {
    await saveApps((await mustGetProduct(productId)).id, readApps(apps));
    return undefined;
  });
}

export async function writeAppsPost(productId: string, formatId: string, apps: FourApps): Promise<Result<string>> {
  return act(async () => makeApps(await mustGetProduct(productId), readApps(apps), text(formatId, 200)));
}
