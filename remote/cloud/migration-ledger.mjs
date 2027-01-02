// Offline/isolated migration driver. No HTTP route invokes this module.
import { createHash } from "node:crypto";
import { cloudMigrations } from "./schema-addon.mjs";
export const hash=val=>createHash("sha256").update(JSON.stringify(val)).digest("hex");
export const query=async(db,sql,args=[])=>(await db.prepare(sql).bind(...args).all()).results;
export const identifier=s=>{
 if(!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(s))throw Error("invalid identifier");
 return '"'+s+'"';
};
export async function migrateLedger(db,migrations,ledger,limit=migrations.length){
 const name=identifier(ledger);
 await db.prepare("CREATE TABLE IF NOT EXISTS "+name+"(version INTEGER PRIMARY KEY,digest TEXT NOT NULL,applied_at INTEGER NOT NULL)").run();
 const rows=await query(db,"SELECT version,digest FROM "+name+" ORDER BY version");
 for(let i=0;i<rows.length;i++){
  if(rows[i].version!==i+1||rows[i].digest!==hash(migrations[i]))throw Error("migration ledger drift");
 }
 if(rows.length>limit||limit>migrations.length)throw Error("invalid target version");
 for(let i=rows.length;i<limit;i++){
  const digest=hash(migrations[i]);
  try{
   await db.batch([...migrations[i].map(sql=>db.prepare(sql)),db.prepare("INSERT INTO "+name+" VALUES(?,?,?)").bind(i+1,digest,Date.now())]);
  }catch(error){
   const seen=await query(db,"SELECT digest FROM "+name+" WHERE version=?",[i+1]);
   if(seen[0]?.digest!==digest)throw error;
  }
 }
 return query(db,"SELECT version,digest FROM "+name+" ORDER BY version");
}
// Caller must supply the actual app's static migration export; do not accept SQL from HTTP.
export async function migrateCloud(db,sourceMigrations){
 await migrateLedger(db,sourceMigrations,"schema_ledger");
 return migrateLedger(db,cloudMigrations,"cloud_schema_ledger");
}
