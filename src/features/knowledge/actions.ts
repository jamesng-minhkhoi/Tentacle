"use server";
import { isFixMoment, releaseName } from "@/lib/moments";
import { isKind, topicsFor, type Kind } from "@/lib/topics";
import { act, UserError } from "@/server/action";
import { db, newId, one, run } from "@/server/db";
import { listMemory } from "@/server/db/create";
import { topicList } from "@/server/db/knowledge";
import { getProduct } from "@/server/db/products";
import { findLines } from "@/server/topic-folder";

async function owner(productId: string) {
  const product = typeof productId === "string" && await getProduct(productId);
  if (!product) throw new UserError("This product is no longer here.");
  return product;
}
async function destination(productId: string, id: string) {
  const product = await owner(productId);
  const { topics } = await topicList(product.id, product.name);
  const topic = topics.find(t => t.id === id);
  if (!topic) throw new UserError("Choose a topic on this product.");
  return { product, topic };
}

export async function changeKind(productId: string, kind: Kind) {
  return act(async () => {
    await owner(productId);
    if (!isKind(kind)) throw new UserError("Choose a product kind.");
    return run("UPDATE product SET knowledge_kind=? WHERE id=?", [kind, productId]);
  });
}

export async function newTopic(productId: string, value: string) {
  return act(async () => {
    const product = await owner(productId);
    const name = typeof value === "string" && value.trim();
    if (!name || name.length > 60 || /[\r\n]/.test(name)) throw new UserError("Give the topic a name up to 60 characters.");
    const reserved = (["app", "business", "game"] as const).flatMap(kind => topicsFor(kind, product.name));
    const id = newId();
    if (reserved.some(t => t.name.replace(/’/g, "'").toLowerCase() === name.replace(/’/g, "'").toLowerCase()) ||
      !await run("INSERT OR IGNORE INTO knowledge_topic(id,product_id,name) VALUES(?,?,?)", [id, productId, name])) {
      throw new UserError("That topic already exists.");
    }
    return id;
  });
}

/** Keep the reference for Undo. While hidden, its lines resolve to About in both screen and prompt. */
export async function hideTopic(productId: string, id: string, hide: boolean) {
  return act(async () => {
    await owner(productId);
    if (!await run("UPDATE OR IGNORE knowledge_topic SET removed_at=? WHERE product_id=? AND id=?", [hide ? Date.now() : null, productId, id])) {
      throw new UserError("Couldn’t change that topic. Check its name is still available.");
    }
    return id;
  });
}

function checked(value: string, max: number) {
  const text = typeof value === "string" && value.trim();
  if (!text || text.length > max) throw new UserError("Keep each line between 1 and " + max + " characters.");
  return text;
}

function insert(productId: string, topic: string, id: string, text: string, at: number, evidence = "You added this") {
  if (topic === "quotes") return {
    sql: "INSERT INTO asset(id,product_id,kind,name,text,source,used_count,created_at) VALUES(?,?,'quote','A saved quote',?,?,0,?)",
    args: [id, productId, text, evidence, at],
  };
  return {
    sql: "INSERT INTO memory_item(id,product_id,part,topic,text,evidence,created_at) VALUES(?,?,?,?,?,?,?)",
    args: [id, productId, topic === "never" ? "never" : "context", topic, text, evidence, at],
  };
}

export async function addLines(productId: string, topic: string, value: string) {
  return act(async () => {
    await destination(productId, topic);
    const lines = typeof value === "string" ? value.split(/\r\n?|\n/).filter(s => s.trim()) : [];
    if (!lines.length || lines.length > 200) throw new UserError("Add 1 to 200 lines at a time.");
    const ids = lines.map(() => newId());
    const now = Date.now();
    await (await db()).batch(lines.map((s, i) => insert(productId, topic, ids[i], checked(s, topic === "quotes" ? 1000 : 300), now + i)), "write");
    return ids;
  });
}

export async function updateLine(productId: string, id: string, quote: boolean, topic: string, value: string) {
  return act(async () => {
    await destination(productId, topic);
    const text = checked(value, quote ? 1000 : 300);
    const changed = quote
      ? await run("UPDATE asset SET text=?,topic=? WHERE product_id=? AND id=? AND kind='quote' AND removed_at IS NULL", [text, topic, productId, id])
      : await run("UPDATE memory_item SET text=?,topic=?,part=? WHERE product_id=? AND id=? AND part IN ('context','never') AND removed_at IS NULL",
        [text, topic, topic === "never" ? "never" : "context", productId, id]);
    if (!changed) throw new UserError("This line is no longer here.");
    return id;
  });
}

export async function hideLines(productId: string, ids: string[], quote: boolean, hide: boolean) {
  return act(async () => {
    await owner(productId);
    if (!Array.isArray(ids) || !ids.length || ids.length > 200 || !ids.every(id => typeof id === "string")) throw new UserError("Choose the lines again.");
    const target = quote ? "asset SET removed_at=? WHERE kind='quote'" : "memory_item SET removed_at=? WHERE part IN ('context','never')";
    return run("UPDATE " + target + " AND product_id=? AND id IN (" + ids.map(() => "?").join() + ")", [hide ? Date.now() : null, productId, ...ids]);
  });
}

export async function decideRelease(productId: string, asset: string, add: boolean) {
  return act(async () => {
    await destination(productId, "features");
    const row = await one("SELECT name FROM asset WHERE id=? AND product_id=? AND kind='moment' AND removed_at IS NULL", [asset, productId]);
    if (!row || isFixMoment(String(row.name))) throw new UserError("That release is no longer here.");
    const id = add ? newId() : null;
    const decision = { sql: "INSERT INTO release_decision(asset_id,line_id) VALUES(?,?)", args: [asset, id] };
    const lines = id ? [insert(productId, "features", id, checked(releaseName(String(row.name)), 300), Date.now(), "From Development")] : [];
    await (await db()).batch([decision, ...lines], "write");
    return id;
  });
}

export async function undoRelease(productId: string, asset: string, line: string | null) {
  return act(async () => {
    await owner(productId);
    await (await db()).batch([
      { sql: "UPDATE memory_item SET removed_at=? WHERE product_id=? AND id=? AND id=(SELECT line_id FROM release_decision WHERE asset_id=?)", args: [Date.now(), productId, line, asset] },
      { sql: "DELETE FROM release_decision WHERE asset_id=? AND line_id IS ? AND asset_id IN (SELECT id FROM asset WHERE product_id=?)", args: [asset, line, productId] },
    ], "write");
    return asset;
  });
}

export async function suggestLines(productId: string, id: string) {
  return act(async () => {
    const { product, topic } = await destination(productId, id);
    const saved = await listMemory(product.id);
    const texts = (part: string) => saved.filter(m => m.part === part).map(m => m.text);
    return findLines(product.folderPath, topic, { claims: texts("never"), lines: [...texts("context"), ...texts("never")] });
  }, { refresh: false });
}
