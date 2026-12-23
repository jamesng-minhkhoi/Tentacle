import "server-only";
import { appsNeeded, emptyApps, isAppleIcon, maxAppLine, shortName, tiles, type FoundApp, type FourApps, type PickedApp } from "@/lib/four-apps";
import { titleFrom } from "@/lib/post-title";
import { parseIcon } from "@/lib/product-icon";
import type { MediaItem, Product } from "@/lib/types";
import { UserError } from "./action";
import { newId } from "./db";
import { getFormat } from "./db/create";
import { saveDraft } from "./db/posts";
import { getSetting, listProductChannels, setSetting } from "./db/products";
import { readMedia, saveMedia } from "./media";
import { fourAppsPng, type AppTile } from "./render/four-apps";
import { ask, askJson, SourceError } from "./search/http";

type Listed = { trackId?: number; trackName?: string; artistName?: string; artworkUrl512?: string };
/** The same words are asked once. Apple allows about 20 searches a minute. */
const asked = new Map<string, FoundApp[]>();

/** Looks an app up in the App Store by name. Runs only when the owner types a name. */
export async function searchApps(words: string): Promise<FoundApp[]> {
  const term = words.trim().toLowerCase();
  if (term.length < 2) return [];
  const known = asked.get(term);
  if (known) return known;
  try {
    const { results = [] } = await askJson<{ results?: Listed[] }>("the App Store", "https://itunes.apple.com/search", { query: { term, entity: "software", country: "us", limit: "6" } });
    const found = results.flatMap((r) => (r.trackId && r.trackName && r.artworkUrl512 && isAppleIcon(r.artworkUrl512) ? [{ id: String(r.trackId), name: shortName(r.trackName), maker: r.artistName ?? "", icon: r.artworkUrl512 }] : []));
    if (asked.size > 200) asked.clear();
    asked.set(term, found);
    return found;
  } catch (error) {
    throw error instanceof SourceError ? new UserError(error.message) : error;
  }
}

/** Keeps an app's icon on this Mac, so the picture can be drawn again without the App Store. */
export async function pickApp({ id, name, icon }: Pick<FoundApp, "id" | "name" | "icon">): Promise<PickedApp> {
  if (!isAppleIcon(icon)) throw new UserError("That app's icon can't be used. Pick another one.");
  try {
    const bytes = Buffer.from(await (await ask("the App Store", icon)).arrayBuffer());
    return { id, name: shortName(name), file: (await saveMedia(bytes)).file };
  } catch (error) {
    throw error instanceof SourceError ? new UserError(error.message) : error;
  }
}

const settingOf = (productId: string) => `four-apps:${productId}`;

/** What was picked last time, so a second post starts from it. */
export async function savedApps(productId: string): Promise<FourApps> {
  const saved = await getSetting(settingOf(productId));
  return saved ? { ...emptyApps, ...JSON.parse(saved) as Partial<FourApps> } : emptyApps;
}
export const saveApps = (productId: string, apps: FourApps) => setSetting(settingOf(productId), JSON.stringify(apps));

async function asData(file: string): Promise<string | undefined> {
  const found = await readMedia(file);
  return found ? `data:${found.mime};base64,${found.bytes.toString("base64")}` : undefined;
}

/** Draws the picture and opens a draft with the line. Sends nothing. */
export async function makeApps(product: Product, { picks, place, line }: FourApps, formatId: string): Promise<string> {
  if (picks.length !== appsNeeded) throw new UserError(`Pick ${appsNeeded} apps first.`);
  const words = line.trim().slice(0, maxAppLine);
  if (!words) throw new UserError("Write a line first.");
  const look = product.icon ? parseIcon(product.icon) : null;
  const own: AppTile = { name: product.name, symbol: look?.symbol, image: look?.file && await asData(look.file) };
  const others = await Promise.all(picks.map(async (p): Promise<AppTile> => ({ name: p.name, image: await asData(p.file) })));
  const all = tiles(others, own, place).filter((t) => t !== null);
  const picture: MediaItem = { ...(await saveMedia(await fourAppsPng(all))), alt: `Four apps: ${all.map((t) => t.name).join(", ")}` };
  const [format, channels] = await Promise.all([getFormat(formatId), listProductChannels(product.id)]);
  const now = Date.now();
  const id = newId();
  await saveDraft({
    id, productId: product.id, title: titleFrom(words), caption: words, media: [picture], source: null, more: [], joined: [],
    channelIds: channels.filter((c) => c.service === "threads").map((c) => c.id), formatName: format?.name ?? null, remixId: null, createdAt: now, updatedAt: now,
  });
  await saveApps(product.id, { picks, place, line: words });
  return id;
}
