import "server-only";
import { makerNumbers, type MakerNumber } from "@/lib/maker-numbers";
import type { Product } from "@/lib/types";
import { listPosts } from "./db/posts";
import { repoActivity } from "./development";
import { revenueActivity } from "./revenue";

const week = 7 * 86_400_000;

/** Numbers already saved on this Mac that a story can start from. Asks nobody outside. */
export async function storyNumbers(product: Product): Promise<MakerNumber[]> {
  const [{ data: books, now }, { data: repo }, posts] = await Promise.all([revenueActivity(product.id), repoActivity(product), listPosts(product.id, ["published"])]);
  const recent = (at: number | null) => at !== null && at <= now && now - at < week;
  const shipped = repo && repo.mergedSince <= now - week ? repo.merged.filter((p) => recent(p.at)).length : null;
  return makerNumbers({ books, posts: new Set(posts.filter((p) => recent(p.sentAt)).map((p) => p.groupId)).size, shipped, now });
}
