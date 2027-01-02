// Operator-only offline staging. Not imported by either serving Worker or CLI.
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { open,lstat,realpath } from "node:fs/promises";
import { join,isAbsolute } from "node:path";
import { expectedLayout,exportSnapshot,manifest,tables,objects,d1Snapshot } from "./schema.mjs";
import { validateReferences } from "./references.mjs";
import { quarantine } from "./quarantine.mjs";
import { localMediaRefs,sniff,verifyObject } from "./media.mjs";
import { hash,identifier as ident,query,migrateLedger,migrateCloud } from "../migration-ledger.mjs";

const MAX_ROWS=20000,MAX_FILE=64*1024*1024,MAX_MEDIA=512*1024*1024;
const chunkSize=25;
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const hex=v=>typeof v==="string"&&/^[a-f0-9]{64}$/.test(v);
const validId=v=>typeof v==="string"&&/^[a-zA-Z0-9_-]{16,100}$/.test(v);
function validateConfig(c){
 if(c?.mode!=="owner-private-staging"||c.frozen!==true||c.cutover!==false||!validId(c.owner)||!validId(c.stage)||!hex(c.snapshotSha256)||!hex(c.mediaManifestSha256)||!isAbsolute(c.snapshotPath)||!isAbsolute(c.mediaRoot) )throw Error("explicit private frozen staging config required");
 if(!Array.isArray(c.excludedSettingKeys)||new Set(c.excludedSettingKeys).size!==c.excludedSettingKeys.length||c.excludedSettingKeys.some(k=>typeof k!=="string"||!k||k.length>200))throw Error("explicit exact exclusion keys required");
 validateResourceIds(c);
}
function validateResourceIds(c){
 const ids=[c.archiveId,c.runtimeId,c.bucketId];
 if(ids.some(v=>!validId(v))||new Set(ids).size!==3)throw Error("distinct approved resource identities required");
}
async function readFrozen(path,max){
 if(!isAbsolute(path)||await realpath(path)!==path)throw Error("canonical frozen path required");
 const h=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW);
 try{const before=await h.stat();if(!before.isFile()||before.size<1||before.size>max||(before.mode&0o077)!==0)throw Error("private bounded frozen file required");
 const bytes=await h.readFile(),after=await h.stat();if(before.size!==after.size||before.mtimeMs!==after.mtimeMs||bytes.length!==before.size)throw Error("frozen file changed");return bytes;
 }finally{await h.close();}
}
async function assertSnapshotFiles(c){
 for(const extension of ["-wal","-shm","-journal"])try{await lstat(c.snapshotPath+extension);throw Error("offline snapshot sidecar present");}catch(e){if(e.code!=="ENOENT")throw e;}
 if(sha(await readFrozen(c.snapshotPath,64*1024*1024))!==c.snapshotSha256)throw Error("frozen SQLite snapshot hash mismatch");
 const root=await lstat(c.mediaRoot);if(!root.isDirectory()||await realpath(c.mediaRoot)!==c.mediaRoot||(root.mode&0o077)!==0)throw Error("private frozen media directory required");
}
async function guardTargets(c,archive,runtime,bucket){
 if(!archive||!runtime||archive===runtime||!bucket)throw Error("private targets required");
 for(const [db,role,resource] of [[archive,"archive",c.archiveId],[runtime,"runtime",c.runtimeId]]){
  const rows=await query(db,"SELECT owner,stage,role,resource FROM migration_owner_guard");
  if(rows.length!==1||rows[0].owner!==c.owner||rows[0].stage!==c.stage||rows[0].role!==role||rows[0].resource!==resource)throw Error("private D1 staging identity mismatch");
 }
 await guardBucket(c,bucket);
}
async function guardBucket(c,bucket){
 const marker=await bucket.head("__private_staging__/"+c.stage);
 if(!marker||marker.size!==0||marker.customMetadata?.owner!==c.owner||marker.customMetadata?.resource!==c.bucketId||marker.customMetadata?.stage!==c.stage)throw Error("private R2 staging identity mismatch");
}
async function inventory(snapshot,c,verify=true){
 const items=[];let total=0;
 for(const r of localMediaRefs(snapshot)){
  const bytes=await readFrozen(join(c.mediaRoot,r.file),MAX_FILE);
  if(!sniff(bytes,r.ext))throw Error("frozen media MIME mismatch");
  total+=bytes.length;if(total>MAX_MEDIA)throw Error("media total limit exceeded");
  const digest=sha(bytes);
  items.push({...r,sha256:digest,size:bytes.length,objectKey:r.product+"/"+digest+"."+r.ext});
 }
 if(verify&&hash(items)!==c.mediaManifestSha256)throw Error("approved frozen media manifest mismatch");
 return items;
}
const control=[["CREATE TABLE migration_stage(id INTEGER PRIMARY KEY CHECK(id=1),source_digest TEXT NOT NULL,media_digest TEXT NOT NULL,role TEXT NOT NULL,next_chunk INTEGER NOT NULL,complete INTEGER NOT NULL CHECK(complete IN (0,1)))","CREATE TABLE migration_media_map(product_id TEXT NOT NULL,source_file TEXT NOT NULL,object_key TEXT NOT NULL,sha256 TEXT NOT NULL,byte_size INTEGER NOT NULL,mime TEXT NOT NULL,PRIMARY KEY(product_id,source_file))"]];
function chunks(db,snapshot,media,role){
 const rows=[];
 for(const name of tables){
  const {columns,rows:values}=snapshot.data[name];
  const sql="INSERT INTO "+ident(name)+"("+columns.map(ident).join(",")+") VALUES("+columns.map(()=>"?").join(",")+")";
  for(const value of values)rows.push(db.prepare(sql).bind(...value));
 }
 for(const m of media)rows.push(db.prepare("INSERT INTO migration_media_map VALUES(?,?,?,?,?,?)").bind(m.product,m.file,m.objectKey,m.sha256,m.size,m.mime));
 if(role==="runtime"){
  const index=new Map(media.map(m=>[m.ref,m]));
  for(const a of objects(snapshot,"asset"))if(a.file!==null){const item=index.get(a.product_id+"/"+a.file);if(!item)throw Error("asset ref absent");rows.push(db.prepare("INSERT INTO cloud_media VALUES(?,?,?,?,?)").bind(a.id,a.product_id,item.objectKey,item.sha256,item.size));}
 }
 return Array.from({length:Math.ceil(rows.length/chunkSize)},(_,i)=>rows.slice(i*chunkSize,(i+1)*chunkSize));
}
async function beginStage(db,expected,triggers,digest,md,role){
  await d1Snapshot(db,expected,MAX_ROWS);
  for(const table of tables)if((await query(db,"SELECT count(*) n FROM "+ident(table)))[0].n!==(table==="prompt_versions"?1:0))throw Error("nonempty private shadow");
  if((await query(db,"SELECT count(*) n FROM migration_media_map"))[0].n!==0)throw Error("nonempty private media map");
  await db.batch([...triggers.map(sql=>db.prepare("DROP TRIGGER "+ident(sql.split(/\s+/)[2]))),db.prepare("DELETE FROM prompt_versions"),db.prepare("INSERT INTO migration_stage VALUES(1,?,?,?,0,0)").bind(digest,md,role)]);
  return (await query(db,"SELECT * FROM migration_stage WHERE id=1"))[0];
}
async function stageDb(db,snapshot,media,expected,migrations,role,{maxChunks=1000}={}){
 if(role==="archive")await migrateLedger(db,migrations,"schema_ledger");
 else await migrateCloud(db,migrations);
 await migrateLedger(db,control,"migration_stage_ledger");
 const digest=manifest(snapshot).digest,md=hash(media),batches=chunks(db,snapshot,media,role),triggers=migrations.flat().filter(sql=>sql.startsWith("CREATE TRIGGER"));
 let [state]=await query(db,"SELECT * FROM migration_stage WHERE id=1");
 if(!state)state=await beginStage(db,expected,triggers,digest,md,role);
 if(state.source_digest!==digest||state.media_digest!==md||state.role!==role||state.next_chunk>batches.length)throw Error("resume identity mismatch");
 // Single operator exclusively owns these inaccessible staging bindings during migration.
 // Every chunk and checkpoint commit atomically; retry resumes at the stored next_chunk.
 let n=0;
 for(let i=state.next_chunk;i<batches.length&&n<maxChunks;i++,n++){
  await db.batch([...batches[i],db.prepare("UPDATE migration_stage SET next_chunk=? WHERE id=1 AND next_chunk=? AND complete=0").bind(i+1,i)]);
 }
 [state]=await query(db,"SELECT * FROM migration_stage WHERE id=1");
 if(state.next_chunk!==batches.length)return {complete:false,checkpoint:state.next_chunk,total:batches.length};
 if(!state.complete)await db.batch([...triggers.map(sql=>db.prepare(sql)),db.prepare("UPDATE migration_stage SET complete=1 WHERE id=1 AND next_chunk=?").bind(batches.length)]);
 if(manifest(await d1Snapshot(db,expected,MAX_ROWS)).digest!==digest)throw Error("final D1 parity failed");
 await verifyMaps(db,snapshot,media,role);
 return {complete:true,checkpoint:batches.length,total:batches.length};
}
async function verifyMaps(db,snapshot,media,role){
 const stored=await query(db,"SELECT product_id,source_file,object_key,sha256,byte_size,mime FROM migration_media_map");
 const mapKey=r=>r.product_id+"/"+r.source_file;
 const target=new Map(stored.map(r=>[mapKey(r),[r.object_key,r.sha256,r.byte_size,r.mime]]));
 if(target.size!==media.length||media.some(m=>JSON.stringify(target.get(m.ref))!==JSON.stringify([m.objectKey,m.sha256,m.size,m.mime])))throw Error("final media map parity failed");
 if(role==="runtime"){
  const actual=await query(db,"SELECT asset_id,product_id,object_key,sha256,byte_size FROM cloud_media");
  const byRef=new Map(media.map(m=>[m.ref,m]));
  const byAsset=new Map(actual.map(a=>[a.asset_id,[a.product_id,a.object_key,a.sha256,a.byte_size]]));
  const assets=objects(snapshot,"asset").filter(a=>a.file!==null);
  if(byAsset.size!==assets.length||assets.some(a=>{const m=byRef.get(a.product_id+"/"+a.file);return !m||JSON.stringify(byAsset.get(a.id))!==JSON.stringify([a.product_id,m.objectKey,m.sha256,m.size]);}))throw Error("final asset map parity failed");
 }
}
// Private preparation only: called by an explicitly configured offline operator.
 // Never returns content, paths, keys or raw media. Output hash is copied into config
 // before staging; exclusions must be explicitly classified by key in private config.
export async function previewProductionManifest({config:c,migrations}){
 validateConfig(c);
 await assertSnapshotFiles(c);
 const expected=expectedLayout(migrations),source=new DatabaseSync(c.snapshotPath,{readOnly:true});
 let snapshot;
 try{snapshot=exportSnapshot(source,expected,{rowLimit:MAX_ROWS,excluded:c.excludedSettingKeys});}
 finally{source.close();}
 validateReferences(snapshot);
 const media=await inventory(snapshot,c,false);
 await assertSnapshotFiles(c);
 return {sourceDigest:manifest(snapshot).digest,mediaManifestSha256:hash(media),mediaCount:media.length,mediaBytes:media.reduce((n,m)=>n+m.size,0),excludedSettings:c.excludedSettingKeys.length,tableCounts:Object.fromEntries(tables.map(t=>[t,snapshot.data[t].rows.length]))};
}
// No credentials, network or provider account lookups. The operator supplies approved
// private D1/R2 bindings via an authenticated transport and pre-created identity markers.
export async function stageProduction({config:c,archive,runtime,bucket,migrations,maxChunks=1000}){
 validateConfig(c);
 if(!Number.isInteger(maxChunks)||maxChunks<1||maxChunks>1000)throw Error("invalid checkpoint budget");
 await guardTargets(c,archive,runtime,bucket);
 await assertSnapshotFiles(c);
 const expected=expectedLayout(migrations),source=new DatabaseSync(c.snapshotPath,{readOnly:true});
 let snapshot;
 try{snapshot=exportSnapshot(source,expected,{rowLimit:MAX_ROWS,excluded:c.excludedSettingKeys});}
 finally{source.close();}
 validateReferences(snapshot);
 const media=await inventory(snapshot,c),{runtime:staged}=quarantine(snapshot);
 validateReferences(staged);
 const refs=new Set(localMediaRefs(staged).map(r=>r.ref)),runtimeMedia=media.filter(m=>refs.has(m.ref));
 await assertSnapshotFiles(c);
 const archiveStatus=await stageDb(archive,snapshot,media,expected,migrations,"archive",{maxChunks});
 if(!archiveStatus.complete)return {archive:archiveStatus,runtime:null,cutover:false};
 for(const item of media){
  const bytes=await readFrozen(join(c.mediaRoot,item.file),MAX_FILE);
  if(sha(bytes)!==item.sha256||bytes.length!==item.size)throw Error("frozen media drift");
  if(!await bucket.head(item.objectKey))await bucket.put(item.objectKey,bytes,{onlyIf:{etagDoesNotMatch:"*"},httpMetadata:{contentType:item.mime},customMetadata:{sha256:item.sha256,product:item.product}});
  await verifyObject(bucket,item);
 }
 const runtimeStatus=await stageDb(runtime,staged,runtimeMedia,expected,migrations,"runtime",{maxChunks});
 return {archive:archiveStatus,runtime:runtimeStatus,rows:tables.reduce((n,t)=>n+snapshot.data[t].rows.length,0),mediaCount:media.length,excludedSettings:c.excludedSettingKeys.length,cutover:false,dispatchEnabled:false};
}
