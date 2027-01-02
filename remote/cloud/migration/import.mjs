// Bounded fixture-only shadow import. No production binding, database path, or HTTP route here.
import { hash,identifier as ident,migrateLedger,migrateCloud,query } from "../migration-ledger.mjs";
import { assertSnapshot,d1Snapshot,manifest,objects,tables } from "./schema.mjs";
import { validateReferences } from "./references.mjs";
import { localMediaRefs } from "./media.mjs";
const changes=[
 "CREATE TABLE migration_snapshot(id INTEGER PRIMARY KEY CHECK(id=1),digest TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('archive','runtime')),media_digest TEXT NOT NULL)",
 "CREATE TABLE migration_media_map(product_id TEXT NOT NULL,source_file TEXT NOT NULL,object_key TEXT NOT NULL,sha256 TEXT NOT NULL,byte_size INTEGER NOT NULL CHECK(byte_size>0),mime TEXT NOT NULL,PRIMARY KEY(product_id,source_file))"
];
export async function assertFixtureTarget(db,nonce,role){
 if(typeof nonce!=="string"||!/^fixture-[a-zA-Z0-9_-]{16,100}$/.test(nonce)||!["archive","runtime"].includes(role))throw Error("fixture-only target required");
 let rows;
 try{rows=await query(db,"SELECT nonce,role,mode FROM migration_fixture_guard");}catch{throw Error("fixture-only target guard missing");}
 if(rows.length!==1||rows[0].nonce!==nonce||rows[0].role!==role||rows[0].mode!=="synthetic-only")throw Error("fixture-only target guard mismatch");
}
function validateMediaEntry(m,r){
 if(!r||m.product!==r.product||m.file!==r.file||m.mime!==r.mime||m.ext!==r.ext)throw Error("media manifest reference mismatch");
 if(typeof m.sha256!=="string"||!/^[a-f0-9]{64}$/.test(m.sha256)||m.objectKey!==r.product+"/"+m.sha256+"."+r.ext||!Number.isSafeInteger(m.size)||m.size<1||m.size>2*1024*1024)throw Error("media manifest checksum/size mismatch");
}
function validateMediaManifest(snapshot,media){
 const refs=localMediaRefs(snapshot);
 const expected=new Map(refs.map(r=>[r.ref,r]));
 if(!Array.isArray(media)||media.length!==refs.length)throw Error("media manifest inventory mismatch");
 for(const m of media){
  const r=expected.get(m.ref);
  validateMediaEntry(m,r);
  expected.delete(m.ref);
 }
 if(expected.size)throw Error("media manifest incomplete");
}
async function prepareTarget(db,migrations,role){
 if(role==="archive")await migrateLedger(db,migrations,"schema_ledger");
 else await migrateCloud(db,migrations);
 await migrateLedger(db,[changes],"migration_control_ledger");
}
function dataStatements(db,snapshot){
 const statements=[];
 for(const name of tables){
  const {columns,rows}=snapshot.data[name];
  const sql="INSERT INTO "+ident(name)+"("+columns.map(ident).join(",")+") VALUES("+columns.map(()=>"?").join(",")+")";
  for(const row of rows)statements.push(db.prepare(sql).bind(...row));
 }
 return statements;
}
function mediaStatements(db,snapshot,media,role){
 const rows=media.map(m=>db.prepare("INSERT INTO migration_media_map VALUES(?,?,?,?,?,?)").bind(m.product,m.file,m.objectKey,m.sha256,m.size,m.mime));
 if(role==="runtime"){
  const byRef=new Map(media.map(m=>[m.ref,m]));
  for(const asset of objects(snapshot,"asset")){
   if(asset.file===null)continue;
   const item=byRef.get(asset.product_id+"/"+asset.file);
   if(!item)throw Error("missing asset inventory mapping");
   rows.push(db.prepare("INSERT INTO cloud_media VALUES(?,?,?,?,?)").bind(asset.id,asset.product_id,item.objectKey,item.sha256,item.size));
  }
 }
 return rows;
}
async function verifyMaps(db,snapshot,media,role){
 const actual=await query(db,"SELECT product_id,source_file,object_key,sha256,byte_size,mime FROM migration_media_map ORDER BY product_id,source_file");
 const expected=media.map(m=>({product_id:m.product,source_file:m.file,object_key:m.objectKey,sha256:m.sha256,byte_size:m.size,mime:m.mime})).sort((a,b)=>(a.product_id+"/"+a.source_file).localeCompare(b.product_id+"/"+b.source_file));
 // SQLite binary sorting for syntax-restricted ASCII names; compare by explicit key rather than order.
 const keyed=rows=>Object.fromEntries(rows.map(r=>[r.product_id+"/"+r.source_file,[r.object_key,r.sha256,r.byte_size,r.mime]]).sort(([a],[b])=>a.localeCompare(b)));
 if(hash(keyed(actual))!==hash(keyed(expected)))throw Error("media mapping parity failed");
 if(role==="runtime"){
  const byRef=new Map(media.map(m=>[m.ref,m]));
  const expectedAssets=objects(snapshot,"asset").filter(a=>a.file!==null).map(a=>{
   const m=byRef.get(a.product_id+"/"+a.file);if(!m)throw Error("asset inventory missing");
   return [a.id,a.product_id,m.objectKey,m.sha256,m.size];
  }).sort(([a],[b])=>a.localeCompare(b));
  const stored=(await query(db,"SELECT asset_id,product_id,object_key,sha256,byte_size FROM cloud_media")).map(r=>[r.asset_id,r.product_id,r.object_key,r.sha256,r.byte_size]).sort(([a],[b])=>a.localeCompare(b));
  if(hash(stored)!==hash(expectedAssets))throw Error("asset mapping parity failed");
 }
}
async function emptyTarget(db){
 for(const name of tables){
  const [{n}]=await query(db,"SELECT count(*) n FROM "+ident(name));
  if(n!==(name==="prompt_versions"?1:0))throw Error("target contains unexpected rows");
 }
 if((await query(db,"SELECT count(*) n FROM migration_media_map"))[0].n!==0)throw Error("target media map not empty");
}
export async function importShadow(db,snapshot,expected,migrations,media,nonce,role){
 await assertFixtureTarget(db,nonce,role);
 assertSnapshot(snapshot,expected);
 validateReferences(snapshot);
 validateMediaManifest(snapshot,media);
 await prepareTarget(db,migrations,role);
 await d1Snapshot(db,expected); // Verify exact source table/index/trigger shape before inserting data.
 const digest=manifest(snapshot).digest,mediaDigest=hash(media);
 const old=(await query(db,"SELECT digest,role,media_digest FROM migration_snapshot WHERE id=1"))[0];
 if(old){
  if(old.digest!==digest||old.role!==role||old.media_digest!==mediaDigest)throw Error("shadow import identity conflict");
  if(manifest(await d1Snapshot(db,expected)).digest!==digest)throw Error("shadow row drift");
  await verifyMaps(db,snapshot,media,role);
  return "replay";
 }
 await emptyTarget(db);
 const triggers=migrations.flat().filter(sql=>sql.startsWith("CREATE TRIGGER"));
 const statements=[
  ...triggers.map(sql=>db.prepare("DROP TRIGGER "+ident(sql.split(/\s+/)[2]))),
  db.prepare("DELETE FROM prompt_versions"),
  ...dataStatements(db,snapshot),
  ...mediaStatements(db,snapshot,media,role),
  ...triggers.map(sql=>db.prepare(sql)),
  db.prepare("INSERT INTO migration_snapshot VALUES(1,?,?,?)").bind(digest,role,mediaDigest)
 ];
 // Atomic for bounded fixture only. Large approved real import requires partial-shadow checkpoint/resume.
 if(statements.length>300)throw Error("fixture import exceeds batch ceiling");
 await db.batch(statements);
 if(manifest(await d1Snapshot(db,expected)).digest!==digest)throw Error("shadow row parity failed");
 await verifyMaps(db,snapshot,media,role);
 return "imported";
}
