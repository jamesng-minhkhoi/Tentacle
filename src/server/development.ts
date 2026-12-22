import "server-only";
import { repoName, type RepoData } from "@/lib/repo";
import type { Product } from "@/lib/types";
import { getSetting, setSetting } from "./db/products";
import { freshFor, readIfDue } from "./freshness";
import { readRepo } from "./github";

const keyOf = (product: Product) => `development:${product.id}`;

/** The last numbers read from GitHub. Does not call GitHub. */
export async function savedRepo(product: Product): Promise<RepoData | null> {
  const saved = await getSetting(keyOf(product));
  const data = saved ? JSON.parse(saved) as RepoData : null;
  return data && data.repo === repoName(product.repoUrl) ? data : null;
}

/** The same, with the moment it was read, so one screen never mixes two moments. */
export const repoActivity = async (product: Product) => ({ data: await savedRepo(product), now: Date.now() });

/** Reads GitHub unless the numbers are recent. True when something new was saved. */
export async function refreshRepo(product: Product): Promise<boolean> {
  const repo = repoName(product.repoUrl);
  if (!repo) return false;
  const saved = await savedRepo(product);
  return readIfDue(`github:${product.id}:${repo}`, freshFor.github, saved?.fetchedAt ?? null, async () => {
    await setSetting(keyOf(product), JSON.stringify(await readRepo(repo)));
    return true;
  });
}
