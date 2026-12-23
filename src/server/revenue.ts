import "server-only";
import { toBooks } from "@/lib/books";
import type { RevenueData } from "@/lib/revenue";
import { UserError } from "./action";
import { getSetting, setSetting } from "./db/products";
import { forgetFailure, freshFor, readIfDue } from "./freshness";
import { savedPolar } from "./polar-sales";
import { findProject, readRevenue, RevenueCatError, revenueCatStandIn } from "./revenuecat";
import { readSecret, writeSecret } from "./secrets";

export type RevenueState = "connected" | "key-rejected" | "offline";
type Saved = { projectId: string; state: RevenueState; problem: string | null; data: RevenueData };

const settingOf = (productId: string) => `revenue:${productId}`;
const secretOf = (productId: string) => `revenuecat:${productId}`;
const readKey = async (productId: string) => (revenueCatStandIn() ? "sk_stand_in" : readSecret(secretOf(productId)));
const save = (productId: string, saved: Saved) => setSetting(settingOf(productId), JSON.stringify(saved));

/** The last numbers read from RevenueCat, or null when this product isn't connected. Does not call RevenueCat. */
export async function savedRevenue(productId: string): Promise<Saved | null> {
  const saved = await getSetting(settingOf(productId));
  return saved ? JSON.parse(saved) as Saved : null;
}

/** Everything this product earns, from every store, as last read. `waiting` means Polar still has to be read for the first time. `now` keeps one screen on one moment. */
export async function revenueActivity(productId: string) {
  const [app, { data: polar, waiting }] = await Promise.all([savedRevenue(productId), savedPolar(productId)]);
  return { data: toBooks(app ? { ...app.data, sales: app.data.sales ?? null, sellers: app.data.sellers ?? null } : null, polar), waiting, now: Date.now() };
}

/** Checks the key by reading every number with it, then stores it in Keychain. A key that fails changes nothing. */
export async function connectRevenue(productId: string, key: string): Promise<{ project: string }> {
  const clean = key.trim();
  if (!/^sk_[A-Za-z0-9_-]{8,300}$/.test(clean)) throw new UserError("That doesn't look like a RevenueCat secret key. It starts with sk_.");
  try {
    const project = await findProject(clean);
    const data = await readRevenue(clean, project, Date.now());
    if (!revenueCatStandIn()) await writeSecret(secretOf(productId), clean);
    await save(productId, { projectId: project.id, state: "connected", problem: null, data });
    forgetFailure(settingOf(productId));
    return { project: project.name };
  } catch (error) {
    if (error instanceof RevenueCatError) throw new UserError(error.message);
    throw error;
  }
}

async function read(productId: string, before: Saved): Promise<boolean> {
  const key = await readKey(productId);
  try {
    if (!key) throw new RevenueCatError("rejected", "The key is no longer in your Keychain. Paste it again.");
    const data = await readRevenue(key, { id: before.projectId, name: before.data.project }, Date.now());
    if (await readKey(productId) !== key) return false; // Replaced while this was reading; the new key saved its own numbers.
    await save(productId, { ...before, state: "connected", problem: null, data });
    return true;
  } catch (error) {
    if (!(error instanceof RevenueCatError)) throw error;
    const state = error.kind === "rejected" || error.kind === "permission" ? "key-rejected" : "offline";
    if (await readKey(productId) === key) await save(productId, { ...before, state, problem: error.message });
    throw new UserError(error.message);
  }
}

/** Reads RevenueCat unless the numbers are recent. True when something new was saved. */
export async function refreshRevenue(productId: string): Promise<boolean> {
  const saved = await savedRevenue(productId);
  // Numbers from before Tentacle kept sales are due at once.
  return saved !== null && readIfDue(settingOf(productId), freshFor.revenuecat, saved.data.sales === undefined ? 0 : saved.data.fetchedAt, () => read(productId, saved));
}
