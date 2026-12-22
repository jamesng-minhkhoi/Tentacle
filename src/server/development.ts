import "server-only";
import { repoName, type RepoData } from "@/lib/repo";
import type { Product } from "@/lib/types";
import { getSetting, setSetting } from "./db/products";
import { readRepo } from "./github";

const freshFor = 15 * 60_000;
const running = new Map<string, Promise<void>>();
const keyOf = (product: Product) => `development:${product.id}`;

/** The last numbers read from GitHub. Does not call GitHub. */
export async function savedRepo(product: Product): Promise<RepoData | null> {
  const saved = await getSetting(keyOf(product));
  const data = saved ? JSON.parse(saved) as RepoData : null;
  return data && data.repo === repoName(product.repoUrl) ? data : null;
}

/** The same, with the moment it was read, so one screen never mixes two moments. */
export const repoActivity = async (product: Product) => ({ data: await savedRepo(product), now: Date.now() });

/** Reads GitHub unless the numbers are recent. Two screens asking at once share one read. True when something new was saved. */
export async function refreshRepo(product: Product): Promise<boolean> {
  const repo = repoName(product.repoUrl);
  if (!repo) return false;
  const saved = await savedRepo(product);
  if (saved && Date.now() - saved.fetchedAt < freshFor) return false;
  const key = `${product.id} ${repo}`;
  const work = running.get(key) ?? readRepo(repo).then(async (data) => { await setSetting(keyOf(product), JSON.stringify(data)); }).finally(() => running.delete(key));
  running.set(key, work);
  await work;
  return true;
}
