// Offline source-shape contract; no live data directory, credentials, or source file path is accepted.
import { DatabaseSync } from "node:sqlite";
import { hash,identifier as ident,query } from "../migration-ledger.mjs";
export const tables=["setting","product","channel","asset","memory_item","format","remix_session","draft","post","metric_day","search_day","knowledge_topic","release_decision","place","place_skip","place_use","lock","batch","autopilots","runners","prompt_versions","autopilot_runs","run_steps","step_attempts","artifacts","approvals","outward_actions"];
const sourceObjects="SELECT type,name,tbl_name,sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY type,name";
const normalized=rows=>rows.map(r=>[r.type,r.name,r.tbl_name,r.sql.replace(/\s+/g," ").trim()]);
const columnShape=columns=>columns.map(c=>({name:c.name,type:c.type,notnull:Boolean(c.notnull),pk:c.pk,default:c.dflt_value}));
const keys=columns=>columns.filter(c=>c.pk).sort((a,b)=>a.pk-b.pk).map(c=>ident(c.name));
function sourceLayout(db){
 const objects=normalized(db.prepare(sourceObjects).all());
 const names=objects.filter(r=>r[0]==="table").map(r=>r[1]).sort();
 if(JSON.stringify(names)!==JSON.stringify([...tables].sort()))throw Error("source table inventory mismatch");
 const columns=Object.fromEntries(tables.map(name=>[name,columnShape(db.prepare("PRAGMA table_info("+ident(name)+")").all())]));
 return {objects,columns};
}
export function expectedLayout(migrations){
 const db=new DatabaseSync(":memory:");
 try{
  for(const migration of migrations)for(const sql of migration)db.exec(sql);
  const layout=sourceLayout(db);
  return {version:migrations.length,migrationHash:hash(migrations),layout,layoutHash:hash(layout)};
 }finally{db.close();}
}
function assertSource(db,expected){
 if(Number(db.prepare("PRAGMA user_version").get().user_version)!==expected.version)throw Error("source schema version mismatch");
 if(hash(sourceLayout(db))!==expected.layoutHash)throw Error("source schema fingerprint mismatch");
 if(db.prepare("PRAGMA integrity_check").get().integrity_check!=="ok"||db.prepare("PRAGMA foreign_key_check").all().length)throw Error("source integrity check failed");
}
// Default deny before SELECT value. Even unknown key names are not printed or logged.
// Explicit review required to extend this policy; no prefix wildcards or connection/cache/secret settings.
const settingsPolicy=new Map([["synced-at",v=>typeof v==="string"&&/^\d{1,16}$/.test(v)&&Number.isSafeInteger(Number(v))&&Number(v)>=0]]);
function approvedSettings(db,excluded=[]){
 const names=db.prepare("SELECT key FROM setting ORDER BY key").all();
 if(names.length>1000||names.some(r=>!settingsPolicy.has(r.key)&&!excluded.includes(r.key))||excluded.some(k=>settingsPolicy.has(k)||!names.some(r=>r.key===k)))throw Error("unclassified setting key: export blocked before reading values");
 const rows=names.filter(r=>settingsPolicy.has(r.key)).map(({key})=>db.prepare("SELECT key,value FROM setting WHERE key=?").get(key));
 if(rows.some(r=>!r||!settingsPolicy.get(r.key)(r.value)))throw Error("allowed setting failed value policy");
 return rows;
}
function checkedCell(v,c){
 if(v===null){if(c.notnull||c.pk)throw Error("missing required cell");return v;}
 if(c.type==="TEXT"&&typeof v==="string"&&v.length<=65536)return v;
 if(c.type==="INTEGER"&&Number.isSafeInteger(v))return v;
 if(c.type==="REAL"&&typeof v==="number"&&Number.isFinite(v))return v;
 throw Error("unexpected source cell type");
}
function verifyRows(table,entry,columns,rowLimit){
 if(JSON.stringify(entry.columns)!==JSON.stringify(columns.map(c=>c.name)))throw Error("column parity failed: "+table);
 const primary=columns.map((c,i)=>c.pk?i:-1).filter(i=>i>=0);
 if(!Array.isArray(entry.rows)||entry.rows.length>rowLimit)throw Error("fixture row ceiling exceeded");
 const seen=new Set();
 for(const r of entry.rows){
  if(!Array.isArray(r)||r.length!==columns.length)throw Error("row width mismatch");
  r.forEach((v,i)=>checkedCell(v,columns[i]));
  const key=JSON.stringify(primary.map(i=>r[i]));
  if(seen.has(key))throw Error("duplicate primary key");
  seen.add(key);
 }
}
export function assertSnapshot(snapshot,expected,rowLimit=250){
 if(snapshot.version!==expected.version||snapshot.migrationHash!==expected.migrationHash||snapshot.layoutHash!==expected.layoutHash)throw Error("snapshot schema identity mismatch");
 if(JSON.stringify(Object.keys(snapshot.data))!==JSON.stringify(tables))throw Error("snapshot table inventory mismatch");
 if(tables.reduce((n,name)=>n+snapshot.data[name].rows.length,0)>rowLimit)throw Error("fixture row ceiling exceeded");
 for(const name of tables)verifyRows(name,snapshot.data[name],expected.layout.columns[name],rowLimit);
 // Importers must re-check the allowlist, even for a snapshot not created by this exporter.
 if(snapshot.data.setting.rows.some(([key,value])=>!settingsPolicy.has(key)||!settingsPolicy.get(key)(value)))throw Error("snapshot setting not approved");
}
function selectTable(db,name,columns,settings){
 const rows=name==="setting"?settings:db.prepare("SELECT "+columns.map(c=>ident(c.name)).join(",")+" FROM "+ident(name)+" ORDER BY "+keys(columns).join(",")).all();
 return {columns:columns.map(c=>c.name),rows:rows.map(r=>columns.map(c=>r[c.name]))};
}
// Caller supplies an already authorized readonly snapshot adapter; no filesystem path and no
// production DB opener in this module. Synthetic runner below only supplies generated fixtures.
export function exportSnapshot(db,expected,{rowLimit=250,excluded=[]}={}){
 db.exec("BEGIN");
 try{
  assertSource(db,expected);
  const settings=approvedSettings(db,excluded);
  const count=tables.reduce((n,name)=>n+db.prepare("SELECT count(*) n FROM "+ident(name)).get().n,0);
  if(count>rowLimit)throw Error("fixture source row ceiling exceeded");
  const data=Object.fromEntries(tables.map(name=>[name,selectTable(db,name,expected.layout.columns[name],settings)]));
  const snapshot={version:expected.version,migrationHash:expected.migrationHash,layoutHash:expected.layoutHash,data};
  assertSnapshot(snapshot,expected,rowLimit);
  db.exec("COMMIT");
  return snapshot;
 }catch(error){db.exec("ROLLBACK");throw error;}
}
export const manifest=snapshot=>({schema:snapshot.layoutHash,digest:hash(snapshot),tables:Object.fromEntries(tables.map(name=>[name,{rows:snapshot.data[name].rows.length,sha256:hash(snapshot.data[name])}]))});
export function objects(snapshot,name){
 const entry=snapshot.data[name];
 return entry.rows.map(r=>Object.fromEntries(entry.columns.map((c,i)=>[c,r[i]])));
}
export function withRows(snapshot,name,rows){
 const columns=snapshot.data[name].columns;
 snapshot.data[name]={columns,rows:rows.map(r=>columns.map(c=>r[c]))};
}
export async function d1Snapshot(db,expected,rowLimit=250){
 const actual=normalized((await query(db,sourceObjects)).filter(r=>tables.includes(r.tbl_name)));
 if(hash(actual)!==hash(expected.layout.objects))throw Error("target schema object parity failed");
 const data={};
 for(const name of tables){
  const columns=columnShape(await query(db,"PRAGMA table_info("+ident(name)+")"));
  if(hash(columns)!==hash(expected.layout.columns[name]))throw Error("target column parity failed: "+name);
  const rows=await query(db,"SELECT "+columns.map(c=>ident(c.name)).join(",")+" FROM "+ident(name)+" ORDER BY "+keys(columns).join(","));
  data[name]={columns:columns.map(c=>c.name),rows:rows.map(r=>columns.map(c=>r[c.name]))};
 }
 const snapshot={version:expected.version,migrationHash:expected.migrationHash,layoutHash:expected.layoutHash,data};
 assertSnapshot(snapshot,expected,rowLimit);
 if((await query(db,"PRAGMA foreign_key_check")).length)throw Error("target foreign key check failed");
 return snapshot;
}
