import "server-only";
import type { InValue } from "@libsql/client";
import type { Format, MemoryItem } from "@/lib/types";
import { UserError } from "../action";
import type { ResearchPlan } from "../research-manifest";
import { db } from ".";

function formatRow(f: Format): Record<string, InValue> {
  return { id:f.id, name:f.name, type:f.type, channel:f.channel, example:f.example, why:f.why, has_image:Number(f.hasImage),
    source:f.source, parts:JSON.stringify(f.parts), edited:1, languages:JSON.stringify(f.languages), examples:null, removed_at:null };
}
function ruleRow(r: MemoryItem): Record<string, InValue> {
  return { id:r.id, product_id:r.productId, part:r.part, channel:r.channel, text:r.text, evidence:r.evidence,
    languages:JSON.stringify(r.languages), scope:null, hours:null, topic:null, removed_at:null };
}
type Planned = { table: "format" | "memory_item"; record: Record<string, InValue>; createdAt: number };
export async function importResearch(plan: ResearchPlan, apply: boolean) {
  const tx = await (await db()).transaction(apply ? "write" : "read");
  const rows: Planned[] = [
    ...plan.formats.map(f => ({table:"format" as const,record:formatRow(f),createdAt:f.createdAt})),
    ...plan.rules.map(r => ({table:"memory_item" as const,record:ruleRow(r),createdAt:r.createdAt})),
  ];
  const result: { id: string; table: string; status: string }[] = [];
  try {
    for (const {table,record,createdAt} of rows) {
      const names = Object.keys(record), values = Object.values(record);
      const {rows:found} = await tx.execute({sql:"SELECT "+names.join(",")+" FROM "+table+" WHERE id=?",args:[record.id]});
      if (found.length) {
        if (names.some(k => found[0][k] !== record[k])) throw new UserError("Research ID conflict (existing or removed record preserved): "+record.id);
        result.push({id:String(record.id),table,status:"unchanged"});
      } else {
        result.push({id:String(record.id),table,status:apply?"created":"would-create"});
        if (apply) await tx.execute({sql:"INSERT INTO "+table+" ("+[...names,"created_at"].join(",")+") VALUES ("+[...names,"created_at"].map(()=>"?").join(",")+")",args:[...values,createdAt]});
      }
    }
    await tx.commit();
    return result;
  } catch(error) { await tx.rollback(); throw error; }
}
