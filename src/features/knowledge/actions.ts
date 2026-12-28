"use server";
import { isFixMoment, releaseName } from "@/lib/moments";
import { isKind, topicsFor, type Kind } from "@/lib/topics";
import { act, UserError } from "@/server/action";
import { db, newId, one, run } from "@/server/db";
import { listMemory } from "@/server/db/create";
import * as lines from "@/server/knowledge";
import { checkedLine, insertLine, knowledgeOwner, knowledgeTopic } from "@/server/knowledge";
import { findLines } from "@/server/topic-folder";

export async function changeKind(productId: string, kind: Kind) {
  return act(async () => {
    await knowledgeOwner(productId);
    if (!isKind(kind)) throw new UserError("Choose a product kind.");
    return run("UPDATE product SET knowledge_kind=? WHERE id=?", [kind, productId]);
  });
}

export async function newTopic(productId: string, value: string) {
  return act(async () => {
    const product = await knowledgeOwner(productId);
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
    await knowledgeOwner(productId);
    if (!await run("UPDATE OR IGNORE knowledge_topic SET removed_at=? WHERE product_id=? AND id=?", [hide ? Date.now() : null, productId, id])) {
      throw new UserError("Couldn’t change that topic. Check its name is still available.");
    }
    return id;
  });
}

export const addLines = async (productId: string, topic: string, value: string) => act(() => lines.addLines(productId, topic, value));
export const updateLine = async (productId: string, id: string, quote: boolean, topic: string, value: string) =>
  act(() => lines.updateLine(productId, id, quote, topic, value));
export const hideLines = async (productId: string, ids: string[], quote: boolean, hide: boolean) => act(() => lines.hideLines(productId, ids, quote, hide));

export async function decideRelease(productId: string, asset: string, add: boolean) {
  return act(async () => {
    await knowledgeTopic(productId, "features");
    const row = await one("SELECT name FROM asset WHERE id=? AND product_id=? AND kind='moment' AND removed_at IS NULL", [asset, productId]);
    if (!row || isFixMoment(String(row.name))) throw new UserError("That release is no longer here.");
    const id = add ? newId() : null;
    const decision = { sql: "INSERT INTO release_decision(asset_id,line_id) VALUES(?,?)", args: [asset, id] };
    const lines = id ? [insertLine(productId, "features", id, checkedLine(releaseName(String(row.name)), 300), Date.now(), "From Development")] : [];
    await (await db()).batch([decision, ...lines], "write");
    return id;
  });
}

export async function undoRelease(productId: string, asset: string, line: string | null) {
  return act(async () => {
    await knowledgeOwner(productId);
    await (await db()).batch([
      { sql: "UPDATE memory_item SET removed_at=? WHERE product_id=? AND id=? AND id=(SELECT line_id FROM release_decision WHERE asset_id=?)", args: [Date.now(), productId, line, asset] },
      { sql: "DELETE FROM release_decision WHERE asset_id=? AND line_id IS ? AND asset_id IN (SELECT id FROM asset WHERE product_id=?)", args: [asset, line, productId] },
    ], "write");
    return asset;
  });
}

export async function suggestLines(productId: string, id: string) {
  return act(async () => {
    const { product, topic } = await knowledgeTopic(productId, id);
    const saved = await listMemory(product.id);
    const texts = (part: string) => saved.filter(m => m.part === part).map(m => m.text);
    return findLines(product.folderPath, topic, { claims: texts("never"), lines: [...texts("context"), ...texts("never")] });
  }, { refresh: false });
}
