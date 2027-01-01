import "server-only";
import { UserError } from "../action";
import { all, type Row } from ".";

/** One row by its ID or the first few characters of it. `where` must be written here in the code, never typed by anyone. */
export async function findRow(table: "draft" | "memory_item" | "asset", where: string, productId: string, id: string): Promise<Row | null> {
  if (id.length < 4) throw new UserError("Give at least 4 characters of the ID.");
  const rows = await all(`SELECT * FROM ${table} WHERE product_id = ? AND ${where} AND substr(id, 1, ?) = ? LIMIT 2`, [productId, id.length, id]);
  if (rows.length > 1) throw new UserError(`More than one ID starts with “${id}”. Give more of it.`);
  return rows[0] ?? null;
}
