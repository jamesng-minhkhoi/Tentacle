"use server";
import type { MemoryPart, Result } from "@/lib/types";
import { act, UserError } from "@/server/action";
import { newId } from "@/server/db";
import { listMemory, saveMemory, setMemoryRemoved } from "@/server/db/create";
import { getProduct } from "@/server/db/products";
import { learnVoice } from "@/server/memory";
import { isPart, parts } from "./parts";

async function productOf(id: unknown) {
  const product = typeof id === "string" ? await getProduct(id) : null;
  if (!product) throw new UserError("That product isn't here anymore.");
  return product;
}

function checkText(text: unknown, part: MemoryPart): string {
  const clean = typeof text === "string" ? text.trim() : "";
  if (!clean) throw new UserError("Write something first.");
  if (clean.length > parts[part].max) throw new UserError(`Keep it under ${parts[part].max} characters.`);
  return clean;
}

export async function addMemory(productId: string, part: MemoryPart, text: string): Promise<Result<string>> {
  return act(async () => {
    const product = await productOf(productId);
    if (!isPart(part)) throw new UserError("Choose where this belongs.");
    const id = newId();
    await saveMemory({ id, productId: product.id, part, text: checkText(text, part), evidence: parts[part].evidence, createdAt: Date.now() });
    return id;
  });
}

/** Fixing something Tentacle learned makes it yours. `evidence` is only sent by Undo, to put the old line back. */
export async function editMemory(productId: string, id: string, text: string, evidence?: string): Promise<Result> {
  return act(async () => {
    const product = await productOf(productId);
    const item = (await listMemory(product.id)).find((m) => m.id === id);
    if (!item) throw new UserError("That was removed. Undo the removal first.");
    if (evidence !== undefined && (typeof evidence !== "string" || evidence.length > 200)) throw new UserError("Couldn't restore that.");
    const next = evidence ?? (item.evidence.startsWith("You ") ? item.evidence : "You corrected this");
    await saveMemory({ ...item, text: checkText(text, item.part), evidence: next });
    return undefined;
  });
}

export async function setMemoriesRemoved(ids: string[], removed: boolean): Promise<Result> {
  return act(async () => {
    if (!Array.isArray(ids) || ids.length > 200 || !ids.every((id) => typeof id === "string")) throw new UserError("Couldn't find those items.");
    for (const id of ids) await setMemoryRemoved(id, removed === true);
    return undefined;
  });
}

/** Copies another product's taste (not its facts) as a starting point, skipping what is already here. */
export async function copyTaste(productId: string, fromId: string): Promise<Result<string[]>> {
  return act(async () => {
    const [product, from] = await Promise.all([productOf(productId), productOf(fromId)]);
    const here = new Set((await listMemory(product.id)).filter((m) => m.part === "taste").map((m) => m.text));
    const items = (await listMemory(from.id)).filter((m) => m.part === "taste" && !here.has(m.text));
    if (items.length === 0) throw new UserError(`${from.name} has no taste that isn't already here.`);
    const copies = items.map((m, i) => ({ ...m, id: newId(), productId: product.id, evidence: `Copied from ${from.name}`, createdAt: Date.now() + i }));
    for (const copy of copies) await saveMemory(copy);
    return copies.map((c) => c.id);
  });
}

export async function learnMyVoice(productId: string): Promise<Result<string[]>> {
  return act(async () => learnVoice((await productOf(productId)).id));
}
