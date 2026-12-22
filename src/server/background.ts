import "server-only";
import { listProducts } from "./db/products";
import { refreshRepo, savedRepo } from "./development";
import { refreshRevenue } from "./revenue";
import { refreshSearch } from "./search";

const firstCheck = 15_000;
const checkEvery = 10 * 60_000;
const holder = globalThis as { tentacleBackground?: boolean };

/** One source at a time, so it never competes with the screen being used. Buffer stays out: its Free plan has too few requests. */
export async function refreshDue() {
  for (const product of await listProducts()) {
    const reads = [
      async () => (await savedRepo(product) ? refreshRepo(product) : false), () => refreshRevenue(product.id), () => refreshSearch(product, "quick"), () => refreshSearch(product, "slow"),
    ];
    for (const read of reads) await (read as () => Promise<unknown>)().catch((error: unknown) => console.warn("Background refresh:", error instanceof Error ? error.message : error));
  }
}

/** Asks "is anything due?" while Tentacle runs. After the Mac wakes up, the next check catches up once. */
export function startBackground() {
  if (holder.tentacleBackground) return;
  holder.tentacleBackground = true;
  const check = () => { void refreshDue().catch(console.error).finally(() => setTimeout(check, checkEvery).unref()); };
  setTimeout(check, firstCheck).unref();
}
