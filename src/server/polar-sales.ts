import "server-only";
import type { PolarData, PolarItem } from "@/lib/revenue";
import { UserError } from "./action";
import { getSetting, listProducts, setSetting } from "./db/products";
import { forgetFailure, freshFor, readIfDue } from "./freshness";
import { checkToken, PolarError, polarStandIn, readItems, readSales } from "./polar";
import type { RevenueState } from "./revenue";
import { deleteSecret, readSecret, writeSecret } from "./secrets";

/** One token covers the whole Polar organization, so every product shares it. */
export type PolarConnection = { state: RevenueState; problem: string | null; organization: string; items: PolarItem[]; itemsAt: number };
type Owners = Record<string, string>;

const connectionKey = "polar";
const ownersKey = "polar-owners";
const secret = "polar";
const salesKey = (productId: string) => `polar:${productId}`;
const readKey = async () => (polarStandIn() ? "polar_oat_stand_in" : readSecret(secret));
const read = async <T>(key: string): Promise<T | null> => { const saved = await getSetting(key); return saved ? JSON.parse(saved) as T : null; };
const write = (key: string, value: unknown) => setSetting(key, JSON.stringify(value));

/** The last known state. Does not call Polar. */
export const polarConnection = () => read<PolarConnection>(connectionKey);
const readOwners = async () => await read<Owners>(ownersKey) ?? {};

/** Checks the token by reading with it, then stores it in Keychain. One that fails changes nothing. */
export async function connectPolar(token: string): Promise<{ organization: string; items: number }> {
  const clean = token.trim();
  if (!/^polar_oat_[A-Za-z0-9_-]{8,300}$/.test(clean)) throw new UserError("That doesn't look like a Polar organization token. It starts with polar_oat_.");
  try {
    const { organization, items } = await checkToken(clean);
    if (!polarStandIn()) await writeSecret(secret, clean);
    await write(connectionKey, { state: "connected", problem: null, organization, items, itemsAt: Date.now() } satisfies PolarConnection);
    for (const key of [connectionKey, ...Object.values(await readOwners()).map(salesKey)]) forgetFailure(key);
    return { organization, items: items.filter((i) => !i.archived).length };
  } catch (error) {
    if (error instanceof PolarError) throw new UserError(error.message);
    throw error;
  }
}

/** Forgets the token. Which product owns what is kept for the next time. */
export async function disconnectPolar(): Promise<void> {
  if (!polarStandIn()) await deleteSecret(secret);
  await write(connectionKey, null);
}

/** What this product may pick: its own, and everything no other product has. */
export async function polarChoices(productId: string): Promise<(PolarItem & { mine: boolean })[]> {
  const [connection, owners, products] = await Promise.all([polarConnection(), readOwners(), listProducts()]);
  const free = (id: string) => !products.some((p) => p.id === owners[id]);
  return (connection?.items ?? []).map((item) => ({ ...item, mine: owners[item.id] === productId })).filter((item) => item.mine || (!item.archived && free(item.id)));
}

export async function pickPolarItem(productId: string, itemId: string, mine: boolean): Promise<void> {
  if (!(await polarChoices(productId)).some((item) => item.id === itemId)) throw new UserError("Another product uses this, or it's no longer in Polar.");
  const others = Object.fromEntries(Object.entries(await readOwners()).filter(([id]) => id !== itemId));
  await write(ownersKey, mine ? { ...others, [itemId]: productId } : others);
}

async function picked(productId: string) {
  const [connection, owners] = await Promise.all([polarConnection(), readOwners()]);
  return { connection, items: (connection?.items ?? []).filter((item) => owners[item.id] === productId) };
}

const covers = (data: PolarData, items: PolarItem[]) => data.picks.toSorted().join() === items.map((i) => i.id).toSorted().join();

/** The last numbers read from Polar. `waiting` means what is saved doesn't cover what is picked yet. */
export async function savedPolar(productId: string): Promise<{ data: PolarData | null; waiting: boolean }> {
  const { items } = await picked(productId);
  if (!items.length) return { data: null, waiting: false };
  const data = await read<PolarData>(salesKey(productId));
  return { data: data && items.some((i) => data.picks.includes(i.id)) ? data : null, waiting: !data || !covers(data, items) };
}

/** Runs one read with the saved token, and keeps how it went. The last good numbers always stay. */
async function withToken(work: (key: string, stillTrue: () => Promise<boolean>) => Promise<boolean>): Promise<boolean> {
  const key = await readKey();
  const stillTrue = async () => await readKey() === key && await polarConnection() !== null;
  const note = async (state: RevenueState, problem: string | null) => {
    const connection = await polarConnection();
    if (connection && (connection.state !== state || connection.problem !== problem) && await readKey() === key) await write(connectionKey, { ...connection, state, problem });
  };
  try {
    if (!key) throw new PolarError("rejected", "The token is no longer in your Keychain. Paste it again.");
    const saved = await work(key, stillTrue);
    await note("connected", null);
    return saved;
  } catch (error) {
    if (!(error instanceof PolarError)) throw error;
    await note(error.kind === "rejected" || error.kind === "permission" ? "key-rejected" : "offline", error.message);
    throw new UserError(error.message);
  }
}

/** Reads this product's sales unless they are recent. A new pick counts as due. True when something new was saved. */
export async function refreshPolar(productId: string): Promise<boolean> {
  const { items } = await picked(productId);
  if (!items.length) return false;
  const saved = await read<PolarData>(salesKey(productId));
  return readIfDue(salesKey(productId), freshFor.polar, saved && covers(saved, items) ? saved.fetchedAt : null, () => withToken(async (key, stillTrue) => {
    const data = await readSales(key, items, Date.now());
    if (!await stillTrue()) return false;
    await write(salesKey(productId), data);
    return true;
  }));
}

/** Looks for new or renamed Polar products. True when the list changed. */
export async function refreshPolarItems(): Promise<boolean> {
  const connection = await polarConnection();
  if (!connection) return false;
  return readIfDue(connectionKey, freshFor.polarItems, connection.itemsAt, () => withToken(async (key, stillTrue) => {
    const items = await readItems(key);
    const now = await polarConnection();
    if (!now || !await stillTrue()) return false;
    await write(connectionKey, { ...now, items, itemsAt: Date.now() });
    return JSON.stringify(items) !== JSON.stringify(now.items);
  }));
}
