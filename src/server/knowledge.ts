import "server-only";
import { UserError } from "./action";
import { db, newId, run } from "./db";
import { topicList } from "./db/knowledge";
import { getProduct } from "./db/products";

/** Changes to what is true about a product. The Knowledge screen and the `tentacle` command both come through here. */
export async function knowledgeOwner(productId: string) {
  const product = typeof productId === "string" && await getProduct(productId);
  if (!product) throw new UserError("This product is no longer here.");
  return product;
}
export async function knowledgeTopic(productId: string, id: string) {
  const product = await knowledgeOwner(productId);
  const { topics } = await topicList(product.id, product.name);
  const topic = topics.find(t => t.id === id);
  if (!topic) throw new UserError("Choose a topic on this product.");
  return { product, topic };
}

export function checkedLine(value: string, max: number) {
  const text = typeof value === "string" && value.trim();
  if (!text || text.length > max) throw new UserError("Keep each line between 1 and " + max + " characters.");
  return text;
}

export function insertLine(productId: string, topic: string, id: string, text: string, at: number, evidence = "You added this") {
  if (topic === "quotes") return {
    sql: "INSERT INTO asset(id,product_id,kind,name,text,source,used_count,created_at) VALUES(?,?,'quote','A saved quote',?,?,0,?)",
    args: [id, productId, text, evidence, at],
  };
  return {
    sql: "INSERT INTO memory_item(id,product_id,part,topic,text,evidence,created_at) VALUES(?,?,?,?,?,?,?)",
    args: [id, productId, topic === "never" ? "never" : "context", topic, text, evidence, at],
  };
}

export async function addLines(productId: string, topic: string, value: string, evidence?: string) {
  await knowledgeTopic(productId, topic);
  const lines = typeof value === "string" ? value.split(/\r\n?|\n/).filter(s => s.trim()) : [];
  if (!lines.length || lines.length > 200) throw new UserError("Add 1 to 200 lines at a time.");
  const ids = lines.map(() => newId());
  const now = Date.now();
  await (await db()).batch(lines.map((s, i) => insertLine(productId, topic, ids[i], checkedLine(s, topic === "quotes" ? 1000 : 300), now + i, evidence)), "write");
  return ids;
}

export async function updateLine(productId: string, id: string, quote: boolean, topic: string, value: string) {
  await knowledgeTopic(productId, topic);
  const text = checkedLine(value, quote ? 1000 : 300);
  const changed = quote
    ? await run("UPDATE asset SET text=?,topic=? WHERE product_id=? AND id=? AND kind='quote' AND removed_at IS NULL", [text, topic, productId, id])
    : await run("UPDATE memory_item SET text=?,topic=?,part=? WHERE product_id=? AND id=? AND part IN ('context','never') AND removed_at IS NULL",
      [text, topic, topic === "never" ? "never" : "context", productId, id]);
  if (!changed) throw new UserError("This line is no longer here.");
  return id;
}

export async function hideLines(productId: string, ids: string[], quote: boolean, hide: boolean) {
  await knowledgeOwner(productId);
  if (!Array.isArray(ids) || !ids.length || ids.length > 200 || !ids.every(id => typeof id === "string")) throw new UserError("Choose the lines again.");
  const target = quote ? "asset SET removed_at=? WHERE kind='quote'" : "memory_item SET removed_at=? WHERE part IN ('context','never')";
  return run("UPDATE " + target + " AND product_id=? AND id IN (" + ids.map(() => "?").join() + ")", [hide ? Date.now() : null, productId, ...ids]);
}
