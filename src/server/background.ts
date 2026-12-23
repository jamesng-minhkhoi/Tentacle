import "server-only";
import { isOn } from "@/lib/modules";
import { listProducts } from "./db/products";
import { refreshRepo, savedRepo } from "./development";
import { giveIcons } from "./icons";
import { refreshPolar } from "./polar-sales";
import { refreshRevenue } from "./revenue";
import { refreshSearch } from "./search";

const firstCheck = 15_000;
const checkEvery = 10 * 60_000;
const holder = globalThis as { tentacleBackground?: boolean };

/** A module that is off is not read. One source at a time, so it never competes with the screen being used. Buffer stays out: its Free plan has too few requests. */
export async function refreshDue() {
  for (const product of await listProducts()) {
    const reads = [
      async () => isOn(product, "development") && await savedRepo(product) !== null && refreshRepo(product), async () => isOn(product, "revenue") && refreshRevenue(product.id), async () => isOn(product, "revenue") && refreshPolar(product.id), () => refreshSearch(product, "quick"), () => refreshSearch(product, "slow"),
    ];
    for (const read of reads) await (read as () => Promise<unknown>)().catch((error: unknown) => console.warn("Background refresh:", error instanceof Error ? error.message : error));
  }
}

/** Asks "is anything due?" while Tentacle runs. After the Mac wakes up, the next check catches up once. */
export function startBackground() {
  if (holder.tentacleBackground) return;
  holder.tentacleBackground = true;
  const check = () => { void refreshDue().catch(console.error).finally(() => setTimeout(check, checkEvery).unref()); };
  void giveIcons().catch(console.error);
  setTimeout(check, firstCheck).unref();
}
