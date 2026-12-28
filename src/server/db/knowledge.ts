import "server-only";
import { isKind, topicsFor, type CustomTopic } from "@/lib/topics";
import { all, one } from ".";

export async function topicList(productId: string, name: string) {
  const row = await one("SELECT knowledge_kind FROM product WHERE id = ?", [productId]);
  const kind = isKind(row?.knowledge_kind) ? row.knowledge_kind : "app";
  const custom = await all("SELECT id, name FROM knowledge_topic WHERE product_id = ? AND removed_at IS NULL ORDER BY rowid", [productId]);
  return { kind, topics: topicsFor(kind, name, custom as CustomTopic[]) };
}

export async function decidedReleases(productId: string) {
  const rows = await all("SELECT asset_id FROM release_decision JOIN asset ON asset.id=asset_id WHERE product_id=?", [productId]);
  return new Set(rows.map(r => String(r.asset_id)));
}
