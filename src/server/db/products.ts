import "server-only";
import { defaultLanguage } from "@/lib/languages";
import type { Channel, Module, Product } from "@/lib/types";
import { all, json, num, one, run, text, type Row } from ".";

const readLanguages = (value: unknown): string[] => {
  if (!value) return [defaultLanguage];
  try {
    const parsed = json<unknown>(value);
    return Array.isArray(parsed) && parsed.length ? parsed.filter((v): v is string => typeof v === "string") : [defaultLanguage];
  } catch { return [defaultLanguage]; }
};

const toProduct = (r: Row): Product => ({
  id: String(r.id), slug: String(r.slug), name: String(r.name), folderPath: String(r.folder_path), siteUrl: text(r.site_url),
  repoUrl: text(r.repo_url), modules: json<Module[]>(r.areas), icon: text(r.icon),
  languages: readLanguages(r.languages), language: text(r.language), appleCampaign: text(r.apple_campaign), createdAt: Number(r.created_at),
});

export const listProducts = async () => (await all("SELECT * FROM product WHERE removed_at IS NULL ORDER BY created_at")).map(toProduct);

export async function getProductBySlug(slug: string) {
  const row = await one("SELECT * FROM product WHERE slug = ? AND removed_at IS NULL", [slug]);
  return row && toProduct(row);
}

export async function getProduct(id: string) {
  const row = await one("SELECT * FROM product WHERE id = ?", [id]);
  return row && toProduct(row);
}

export async function saveProduct(p: Product) {
  await run(
    `INSERT INTO product (id, slug, name, folder_path, site_url, repo_url, areas, icon, languages, language, apple_campaign, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
     ON CONFLICT(id) DO UPDATE SET slug=excluded.slug, name=excluded.name, folder_path=excluded.folder_path, site_url=excluded.site_url,
     repo_url=excluded.repo_url, areas=excluded.areas, icon=excluded.icon,
     languages=CASE WHEN ? THEN excluded.languages ELSE product.languages END,
     language=CASE WHEN ? THEN excluded.language ELSE product.language END,
     apple_campaign=CASE WHEN ? THEN excluded.apple_campaign ELSE product.apple_campaign END`,
    [p.id, p.slug, p.name, p.folderPath, p.siteUrl, p.repoUrl, JSON.stringify(p.modules), p.icon,
      JSON.stringify(p.languages?.length ? p.languages : [defaultLanguage]), p.language ?? null, p.appleCampaign ?? null, p.createdAt,
      Number(p.languages !== undefined), Number(p.language !== undefined), Number(p.appleCampaign !== undefined)],
  );
}

const columns = { name: "name", folderPath: "folder_path", siteUrl: "site_url", repoUrl: "repo_url", appleCampaign: "apple_campaign" } as const;
export type ProductDetail = keyof typeof columns;

/** Changes one thing, so two edits at once never undo each other. */
export const setProductDetail = (id: string, detail: ProductDetail, value: string | null) =>
  run(`UPDATE product SET ${columns[detail]} = ? WHERE id = ?`, [value, id]);

export const setProductLanguages = (id: string, languages: string[]) =>
  run("UPDATE product SET languages = ? WHERE id = ?", [JSON.stringify(languages), id]);

export const setProductLanguage = (id: string, language: string | null) =>
  run("UPDATE product SET language = ? WHERE id = ?", [language, id]);

/** The column kept its first name, from when these were called areas. */
export const setProductModules = (id: string, modules: Module[]) => run("UPDATE product SET areas = ? WHERE id = ?", [JSON.stringify(modules), id]);

export const setProductIcon = (id: string, icon: string | null) => run("UPDATE product SET icon = ? WHERE id = ?", [icon, id]);
/** Never over one that was chosen in the meantime. */
export const setFoundIcon = (id: string, icon: string) => run("UPDATE product SET icon = ? WHERE id = ? AND icon IS NULL", [icon, id]);

export const setProductRemoved = (id: string, removed: boolean) =>
  run("UPDATE product SET removed_at = ? WHERE id = ?", [removed ? Date.now() : null, id]);

const toChannel = (r: Row): Channel => ({
  id: String(r.id), organizationId: String(r.organization_id), service: String(r.service), name: String(r.name),
  displayName: String(r.display_name), avatarUrl: text(r.avatar_url), productId: text(r.product_id), timezone: String(r.timezone),
  schedule: json(r.schedule), disconnected: Boolean(num(r.disconnected)), queuePaused: Boolean(num(r.queue_paused)),
});

const threadsFirst = "ORDER BY service != 'threads', service, name";

export const listChannels = async () => (await all(`SELECT * FROM channel WHERE removed_at IS NULL ${threadsFirst}`)).map(toChannel);

export const listProductChannels = async (productId: string) =>
  (await all(`SELECT * FROM channel WHERE product_id = ? AND removed_at IS NULL ${threadsFirst}`, [productId])).map(toChannel);

export const assignChannel = (channelId: string, productId: string | null) =>
  run("UPDATE channel SET product_id = ? WHERE id = ?", [productId, channelId]);

/** Refresh from Buffer. Keeps which product each channel belongs to. */
export async function saveChannels(channels: Omit<Channel, "productId">[]) {
  for (const c of channels) {
    await run(
      `INSERT INTO channel (id, organization_id, service, name, display_name, avatar_url, timezone, schedule, disconnected, queue_paused)
       VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET organization_id=excluded.organization_id, service=excluded.service,
       name=excluded.name, display_name=excluded.display_name, avatar_url=excluded.avatar_url, timezone=excluded.timezone,
       schedule=excluded.schedule, disconnected=excluded.disconnected, queue_paused=excluded.queue_paused, removed_at=NULL`,
      [c.id, c.organizationId, c.service, c.name, c.displayName, c.avatarUrl, c.timezone, JSON.stringify(c.schedule), Number(c.disconnected), Number(c.queuePaused)],
    );
  }
  const keep = channels.map((c) => c.id);
  await run(`UPDATE channel SET removed_at = ? WHERE removed_at IS NULL AND id NOT IN (${keep.map(() => "?").join(",") || "''"})`, [Date.now(), ...keep]);
}

export async function getSetting(key: string) {
  const row = await one("SELECT value FROM setting WHERE key = ?", [key]);
  return row && String(row.value);
}

export const setSetting = (key: string, value: string) =>
  run("INSERT INTO setting (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", [key, value]);
