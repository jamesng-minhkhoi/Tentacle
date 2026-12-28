import "server-only";
import type { PostPart } from "@/lib/types";
import { all, db, json, num, one, run, text, type Row } from ".";

/** One post on a list: the exact words, channels and time that were shown, and a fingerprint of all of it. */
export type BatchItem = {
  draftId: string; title: string; dueAt: number; channels: { id: string; label: string }[]; joined: string[]; parts: PostPart[]; print: string;
  language?: string | null; formatName?: string | null; hook?: string | null; warnings?: string[];
};
/** What happened to one post. `postIds` is empty when nothing reached Buffer. */
export type BatchOutcome = { draftId: string; postIds: string[]; error: string | null };
export type Batch = { id: string; productId: string; items: BatchItem[]; createdAt: number; sentAt: number | null; outcome: BatchOutcome[]; /** A newer list with some of the same drafts. This one can't be sent any more. */ replacedBy: string | null };

const toBatch = (r: Row): Batch => ({
  id: String(r.id), productId: String(r.product_id), items: json(r.items), createdAt: Number(r.created_at), sentAt: num(r.sent_at), outcome: r.outcome ? json(r.outcome) : [], replacedBy: text(r.replaced_by),
});

export async function getBatch(id: string) {
  const row = await one("SELECT * FROM batch WHERE id = ?", [id]);
  return row && toBatch(row);
}

export const listWaitingBatches = async (productId: string, since: number) =>
  (await all("SELECT * FROM batch WHERE product_id = ? AND sent_at IS NULL AND replaced_by IS NULL AND created_at > ? ORDER BY created_at DESC", [productId, since])).map(toBatch);

/** Saves a list and retires every unsent one that holds any of the same drafts, so an old yes can't send old times. */
export async function insertBatch(b: Batch) {
  const drafts = JSON.stringify(b.items.map((i) => i.draftId));
  await (await db()).batch([
    { sql: `UPDATE batch SET replaced_by = ? WHERE product_id = ? AND sent_at IS NULL AND replaced_by IS NULL
        AND EXISTS (SELECT 1 FROM json_each(batch.items) i JOIN json_each(?) d ON d.value = json_extract(i.value, '$.draftId'))`, args: [b.id, b.productId, drafts] },
    { sql: "INSERT INTO batch (id, product_id, items, created_at) VALUES (?,?,?,?)", args: [b.id, b.productId, JSON.stringify(b.items), b.createdAt] },
  ], "write");
}

/** True for the one caller that may send this list. */
export const claimBatch = async (id: string) => (await run("UPDATE batch SET sent_at = ?, outcome = '[]' WHERE id = ? AND sent_at IS NULL AND replaced_by IS NULL", [Date.now(), id])) === 1;

export const saveOutcome = (id: string, outcome: BatchOutcome[]) => run("UPDATE batch SET outcome = ? WHERE id = ?", [JSON.stringify(outcome), id]);
