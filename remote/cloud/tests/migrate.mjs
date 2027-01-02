import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { migrateLedger,hash,query,identifier as ident } from "../migration-ledger.mjs";
const sha=x=>createHash('sha256').update(x).digest('hex');
const exactSource=async(name,hash)=>{
 const src=await readFile(new URL(name,import.meta.url),'utf8');
 assert.equal(sha(src),hash,'source digest mismatch: review and intentionally update parity fixtures when schema changes');return src;
};
const auto=await exactSource('../../../src/server/db/autopilot.ts','c519efba328234054ab25b3914e5ced896ad3ae61aac7caf283a1e37650b08ca');
const schema=await exactSource('../../../src/server/db/schema.ts','fedce549f9e5ce3bf23f85aa8d031111829e23fb498cca711046cfe92fb7fde6');
const sqlModule=schema.replace("migrations: string[][]","migrations").replace('import { autopilotMigration } from "./autopilot";',auto.replace('export const autopilotMigration','const autopilotMigration'));
export const {migrations}=await import('data:text/javascript;base64,'+Buffer.from(sqlModule).toString('base64'));
export {hash,query,ident};
const exec=async(db,sql,args=[])=>db.prepare(sql).bind(...args).run();
export const migrateD1=(db,limit=migrations.length)=>migrateLedger(db,migrations,"schema_ledger",limit);
export const orderedTables=['setting','product','channel','asset','memory_item','format','remix_session','draft','post','metric_day','search_day','knowledge_topic','release_decision','place','place_skip','place_use','lock','batch','autopilots','runners','prompt_versions','autopilot_runs','run_steps','step_attempts','artifacts','approvals','outward_actions'];
export const triggers=migrations.at(-1).filter(sql=>sql.startsWith('CREATE TRIGGER'));
const triggerNames=triggers.map(sql=>sql.split(/\s+/)[2]);
// Reads only fixture datasets. No real DB path or connector is accepted.
export function sqliteMigrate(db,from,to){
 for(let i=from;i<to;i++){db.exec('BEGIN');try{for(const sql of migrations[i])db.exec(sql);db.exec('PRAGMA user_version='+ (i+1));db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}}
}
export function snapshotSqlite(db){
 return Object.fromEntries(orderedTables.map(name=>{
 const columns=db.prepare('PRAGMA table_info('+ident(name)+')').all();
 const keys=columns.filter(c=>c.pk).sort((a,b)=>a.pk-b.pk).map(c=>ident(c.name));
 const select=columns.map(c=>ident(c.name)).join(',');
 const rows=db.prepare('SELECT '+select+' FROM '+ident(name)+' ORDER BY '+keys.join(',')).all().map(row=>columns.map(c=>row[c.name]));
 return [name,{columns:columns.map(c=>c.name),rows}]
 }));
}
export async function snapshotD1(db){
 const result={};
 for(const name of orderedTables){
  const columns=await query(db,'PRAGMA table_info('+ident(name)+')');
  const keys=columns.filter(c=>c.pk).sort((a,b)=>a.pk-b.pk).map(c=>ident(c.name));
  const rows=await query(db,'SELECT '+columns.map(c=>ident(c.name)).join(',')+' FROM '+ident(name)+' ORDER BY '+keys.join(','));
  result[name]={columns:columns.map(c=>c.name),rows:rows.map(row=>columns.map(c=>row[c.name]))};
 }
 return result;
}
export const manifest=snap=>({digest:hash(snap),tables:Object.fromEntries(Object.entries(snap).map(([name,data])=>[name,{rows:data.rows.length,sha256:hash(data)}]))});
export function validateSnapshot(snap){
 assert.deepEqual(Object.keys(snap),orderedTables);
 const rows=name=>snap[name].rows.map(r=>Object.fromEntries(snap[name].columns.map((k,i)=>[k,r[i]])));
 const ids=name=>new Set(rows(name).map(r=>r.id));
 // Exact source declares FKs in autopilot; existing content links are app-managed, check explicitly.
 const products=ids('product'), channels=ids('channel'), posts=ids('post'), places=ids('place'), assets=ids('asset');
 for(const name of ['asset','memory_item','draft','post','search_day','knowledge_topic','place_use','batch','autopilots','remix_session'])for(const r of rows(name))assert(products.has(r.product_id),name+' missing product');
 for(const r of rows('channel'))if(r.product_id!==null)assert(products.has(r.product_id),'missing channel product');
 for(const r of rows('post'))assert(channels.has(r.channel_id),'missing post channel');
 for(const r of rows('metric_day'))assert(posts.has(r.post_id),'missing metric post');
 for(const r of rows('place_use'))assert(places.has(r.place_id),'missing place');
 for(const r of rows('release_decision'))assert(assets.has(r.asset_id),'missing release asset');
 for(const r of rows('setting'))assert(['synced-at','fixture-safe'].includes(r.key),'unclassified setting; import blocked');
 const jsonCols={product:['areas','languages'],channel:['schedule'],memory_item:['scope','languages','hours'],format:['parts','languages','examples'],remix_session:['rounds','learned','brief'],draft:['media','channel_ids','more','joined'],post:['media','metrics','more'],metric_day:['metrics'],place:['fits'],batch:['items']};
 for(const [name,columns] of Object.entries(jsonCols))for(const row of rows(name))for(const col of columns)if(row[col]!==null){assert.equal(typeof row[col],'string');JSON.parse(row[col])}
}
export async function importArchive(db,snap){
 // Synthetic private archive only, never switch runtime traffic to imported live job state.
 validateSnapshot(snap);
 const digest=manifest(snap).digest;
 await exec(db,'CREATE TABLE IF NOT EXISTS snapshot_ledger(id INTEGER PRIMARY KEY CHECK(id=1),digest TEXT NOT NULL)');
 const entry=await query(db,'SELECT digest FROM snapshot_ledger WHERE id=1');
 if(entry[0]){if(entry[0].digest!==digest)throw Error('snapshot digest conflict');assert.equal(manifest(await snapshotD1(db)).digest,digest,'destination drift');return 'replay'}
 for(const name of orderedTables){
  const existing=await query(db,'SELECT count(*) AS n FROM '+ident(name));
  if(name==='prompt_versions'){assert.equal(existing[0].n,1);continue}
  assert.equal(existing[0].n,0,'destination not empty: '+name);
 }
 const statements=triggerNames.map(name=>db.prepare('DROP TRIGGER '+ident(name)));
 statements.push(db.prepare('DELETE FROM prompt_versions')); // Replace exact schema seed with verified source archive row(s).
 for(const name of orderedTables){
  const {columns,rows}=snap[name];
  for(const row of rows)statements.push(db.prepare('INSERT INTO '+ident(name)+'('+columns.map(ident).join(',')+') VALUES('+columns.map(()=>'?').join(',')+')').bind(...row));
 }
 statements.push(...triggers.map(sql=>db.prepare(sql)));
 statements.push(db.prepare('INSERT INTO snapshot_ledger VALUES(1,?)').bind(digest));
 // Bounded synthetic dataset only. Real import needs chunked manifest + inaccessible shadow DB.
 await db.batch(statements);
 assert.equal(manifest(await snapshotD1(db)).digest,digest,'destination parity mismatch');
 return 'imported';
}
