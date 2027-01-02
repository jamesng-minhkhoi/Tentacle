import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtemp,rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { Miniflare,convertV4MiniflareOptions } from "miniflare";
import { fixture } from "./fixtures.mjs";
import { migrations } from "./migrate.mjs";
import { migrateCloud,query } from "../migration-ledger.mjs";
import { expectedLayout,exportSnapshot,d1Snapshot,manifest } from "../migration/schema.mjs";
import { validateReferences } from "../migration/references.mjs";
import { localMediaRefs,inventory,stageObjects } from "../migration/media.mjs";
import { quarantine } from "../migration/quarantine.mjs";
import { importShadow } from "../migration/import.mjs";
import { runFixtureMigration } from "../migration/runner.mjs";

const mf=new Miniflare(convertV4MiniflareOptions({
 modules:true,script:'export default {fetch(){return new Response("Fixture import has no runtime", {status:503})}}',compatibilityDate:"2025-09-23",
 d1Databases:{ARCHIVE:"fixture-archive",RUNTIME:"fixture-runtime",FAIL_ARCHIVE:"fixture-fail-archive",FAIL_RUNTIME:"fixture-fail-runtime",UNGUARDED:"fixture-unguarded"},
 r2Buckets:{MEDIA:"fixture-media",FAIL_MEDIA:"fixture-fail-media"},d1Persist:false,r2Persist:false
}));
const checks=[];
async function pass(name,fn){await fn();checks.push(name);process.stdout.write("PASS "+name+"\n");}
const expected=expectedLayout(migrations);
const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMB/ax1M3sAAAAASUVORK5CYII=","base64");
const fakeFile={file:"fixture.png",mime:"image/png",width:1,height:1};
const archiveOnly={file:"archive-only.png",mime:"image/png",width:1,height:1};
const icon="icon-0123456789abcdef0123456789abcdef.png";
const files=new Map([["fixture-a/fixture.png",png],["fixture-a/archive-only.png",png],["fixture-a/"+icon,png]]);
const nonce="fixture-"+randomUUID();
function sourceFixture(){
 const db=fixture();
 db.exec("CREATE TEMP TABLE migration_fixture_source_guard(nonce TEXT NOT NULL,mode TEXT NOT NULL)");
 db.prepare("INSERT INTO temp.migration_fixture_source_guard VALUES(?,'synthetic-only')").run(nonce);
 // Exact source schema, generated values only. Adapt previous fixtures to current reference rules.
 db.exec("DELETE FROM setting WHERE key='fixture-safe'; UPDATE channel SET schedule='[]'; UPDATE post SET group_id='d1',state='published'; UPDATE release_decision SET line_id='voice';");
 db.prepare("UPDATE product SET icon=? WHERE id='fixture-a'").run("file:"+icon);
 db.prepare("UPDATE batch SET items=? WHERE id='batch1'").run(JSON.stringify([{draftId:"d1",title:"Fixture",dueAt:1,channels:[{id:"ch1",label:"fixture"}],joined:[],parts:[{text:"Synthetic batch",media:[archiveOnly]}],print:"fixture"}]));
 db.prepare("UPDATE post SET media=? WHERE id='post1'").run(JSON.stringify([fakeFile]));
 db.prepare("UPDATE post SET more=? WHERE id='post3'").run(JSON.stringify([{text:"こんにちは",media:[]} ]));
 db.exec("UPDATE post SET group_id='buffer-fixture-remote',buffer_post_id='fixture-remote' WHERE id='post2'");
 return db;
}
async function guard(db,role){
 await db.batch([
  db.prepare("CREATE TABLE migration_fixture_guard(nonce TEXT NOT NULL,role TEXT NOT NULL,mode TEXT NOT NULL)"),
  db.prepare("INSERT INTO migration_fixture_guard VALUES(?,?,'synthetic-only')").bind(nonce,role)
 ]);
}
const args=(source,archive,runtime,bucket,reader=ref=>files.get(ref.ref))=>({mode:"synthetic-only",source,migrations,archive,runtime,bucket,nonce,readSyntheticBytes:reader});
let source;
try{
 await mf.ready;
 const archive=await mf.getD1Database("ARCHIVE"),runtime=await mf.getD1Database("RUNTIME"),failArchive=await mf.getD1Database("FAIL_ARCHIVE"),failRuntime=await mf.getD1Database("FAIL_RUNTIME"),unguarded=await mf.getD1Database("UNGUARDED");
 const bucket=await mf.getR2Bucket("MEDIA"),failBucket=await mf.getR2Bucket("FAIL_MEDIA");
 await Promise.all([guard(archive,"archive"),guard(runtime,"runtime"),guard(failArchive,"archive"),guard(failRuntime,"runtime")]);
 for(const b of [bucket,failBucket])await b.put("__fixture_only__/"+nonce,new Uint8Array(0),{customMetadata:{nonce,mode:"synthetic-only"}});
 source=sourceFixture();
 await pass("Synthetic mode and both shadow guards verified before source access",async()=>{
  const sentinel={exec(){throw Error("source accessed unexpectedly")}};
  await assert.rejects(()=>runFixtureMigration({...args(sentinel,archive,runtime,bucket),mode:"production"}),/synthetic-only migration required/);
  await assert.rejects(()=>runFixtureMigration(args(sentinel,archive,unguarded,bucket)),/fixture-only target guard missing/);
  await assert.rejects(()=>runFixtureMigration({...args(sentinel,runtime,archive,bucket)}),/guard mismatch/);
  await assert.rejects(()=>runFixtureMigration(args(sentinel,archive,runtime,{head:async()=>null})),/media guard mismatch/);
  const unmarked=fixture();try{await assert.rejects(()=>runFixtureMigration(args(unmarked,archive,runtime,bucket)),/source guard missing/);}finally{unmarked.close();}
  assert.equal((await query(unguarded,"SELECT count(*) n FROM sqlite_master WHERE name='product'"))[0].n,0);
 });
 await pass("Exact source schema/version and default-deny settings before value read",async()=>{
  const snapshot=exportSnapshot(source,expected);validateReferences(snapshot);
  assert.equal(snapshot.version,12);assert.equal(snapshot.data.setting.rows.length,1);
  const bad=sourceFixture();
  try{
   bad.prepare("INSERT INTO setting VALUES('unclassified-fixture','synthetic sensitive marker')").run();
   const sql=[];
   const spy={exec:s=>bad.exec(s),prepare:q=>{sql.push(q);return bad.prepare(q);}};
   assert.throws(()=>exportSnapshot(spy,expected),/before reading values/);
   assert.ok(sql.includes("SELECT key FROM setting ORDER BY key"));
   assert.ok(!sql.some(q=>q.startsWith("SELECT key,value")));
   bad.prepare("DELETE FROM setting WHERE key='unclassified-fixture'").run();
   bad.exec("UPDATE setting SET value='not numeric'");
   assert.throws(()=>exportSnapshot(bad,expected),/value policy/);
   bad.exec("PRAGMA user_version=11");
   assert.throws(()=>exportSnapshot(bad,expected),/version mismatch/);
  }finally{bad.close();}
 });
 await pass("Source transaction consistency under synthetic concurrent WAL writer",async()=>{
  const dir=await mkdtemp(join(tmpdir(),"tentacle-migration-fixture-")),path=join(dir,"generated.sqlite");
  const generated=sourceFixture();let reader,writer;
  try{
   generated.exec("VACUUM INTO '"+path.replaceAll("'","''")+"'");
   writer=new DatabaseSync(path);writer.exec("PRAGMA journal_mode=WAL");
   reader=new DatabaseSync(path,{readOnly:true});
   let changed=false;
   const observed={exec:s=>reader.exec(s),prepare:q=>{
    if(q==="SELECT key FROM setting ORDER BY key"&&!changed){
     changed=true;writer.prepare("UPDATE product SET name='new fixture' WHERE id='fixture-a'").run();
    }
    return reader.prepare(q);
   }};
   const snapshot=exportSnapshot(observed,expected);
   const table=snapshot.data.product;
   assert.equal(table.rows[0][table.columns.indexOf("name")],"Tiếng Việt");
   assert.equal(writer.prepare("SELECT name FROM product WHERE id='fixture-a'").get().name,"new fixture");
   assert.ok(changed);
  }finally{reader?.close();writer?.close();generated.close();await rm(dir,{recursive:true,force:true});}
 });
 await pass("Malformed and cross-product references, bad JSON, unsafe paths rejected before byte capability",async()=>{
  const snapshot=exportSnapshot(source,expected);
  const mutate=(table,column,value)=>{const copy=structuredClone(snapshot),t=copy.data[table];t.rows[0][t.columns.indexOf(column)]=value;return copy;};
  for(const [table,col,value] of [["asset","product_id","missing"],["draft","channel_ids",'["unknown"]'],["post","group_id","missing"],["memory_item","scope",'["missing"]'],["asset","version_of","asset1"],["release_decision","line_id","missing"],["batch","items","{}"]])assert.throws(()=>validateReferences(mutate(table,col,value)),/invalid reference/);
  for(const invalid of ["../escape.png","/private.png","https://example.invalid/a.png","%2e%2e.png","a\\b.png","bad.png?secret"])assert.throws(()=>localMediaRefs(mutate("asset","file",invalid)),/invalid local media reference/);
  let calls=0;
  const bad=mutate("asset","file","../escape.png");
  await assert.rejects(()=>inventory(bad,()=>{calls++;return png;}),/invalid local media reference/);
  assert.equal(calls,0);
  await assert.rejects(()=>inventory(snapshot,()=>undefined),/fixture media/);
  await assert.rejects(()=>inventory(snapshot,()=>new Uint8Array(80)),/fixture media/);
 });
 await pass("Exact separate archive plus quarantined runtime, source unchanged, R2 mapping checksums",async()=>{
  const before=manifest(exportSnapshot(source,expected));
  const result=await runFixtureMigration(args(source,archive,runtime,bucket));
  assert.equal(result.archiveStatus,"imported");assert.equal(result.runtimeStatus,"imported");assert.equal(result.dispatchEnabled,false);
  assert.equal(result.media.length,3);assert.equal(result.runtimeMediaCount,2);assert.equal(result.objects.verified,1); // same synthetic PNG, per-product dedup
  assert.deepEqual(result.archiveManifest,before);
  assert.deepEqual(manifest(await d1Snapshot(archive,expected)),before);
  assert.deepEqual(manifest(exportSnapshot(source,expected)),before);
  assert.equal((await query(archive,"SELECT count(*) n FROM autopilot_runs"))[0].n,2);
  assert.equal((await query(runtime,"SELECT count(*) n FROM autopilot_runs"))[0].n,0);
  for(const table of ["lock","batch","runners","autopilots","approvals","outward_actions","setting"])assert.equal((await query(runtime,"SELECT count(*) n FROM "+table))[0].n,0);
  assert.equal((await query(runtime,"SELECT folder_path FROM product WHERE id='fixture-a'"))[0].folder_path,"");
  assert.equal((await query(runtime,"SELECT count(*) n FROM cloud_media"))[0].n,1);
  assert.equal((await query(runtime,"SELECT count(*) n FROM migration_media_map"))[0].n,2);
  assert.equal((await query(archive,"SELECT count(*) n FROM migration_media_map"))[0].n,3);
  assert.equal((await mf.dispatchFetch("https://fixture.invalid/v1/jobs/claim",{method:"POST"})).status,503);
 });
 await pass("Exact repeat replay and changed source or changed target denied",async()=>{
  const result=await runFixtureMigration(args(source,archive,runtime,bucket));
  assert.equal(result.archiveStatus,"replay");assert.equal(result.runtimeStatus,"replay");assert.deepEqual(result.objects.written,[]);
  source.prepare("UPDATE product SET name='changed fixture' WHERE id='fixture-a'").run();
  await assert.rejects(()=>runFixtureMigration(args(source,archive,runtime,bucket)),/identity conflict/);
  source.prepare("UPDATE product SET name='Tiếng Việt' WHERE id='fixture-a'").run();
  await runtime.prepare("UPDATE product SET name='tampered' WHERE id='fixture-a'").run();
  await assert.rejects(()=>runFixtureMigration(args(source,archive,runtime,bucket)),/shadow row drift/);
  await runtime.prepare("UPDATE product SET name='Tiếng Việt' WHERE id='fixture-a'").run();
  await runtime.prepare("UPDATE migration_media_map SET sha256='wrong' WHERE product_id='fixture-a' AND source_file='fixture.png'").run();
  await assert.rejects(()=>runFixtureMigration(args(source,archive,runtime,bucket)),/media mapping parity/);
  const item=(await inventory(exportSnapshot(source,expected),ref=>files.get(ref.ref))).items.find(m=>m.file==="fixture.png");
  await runtime.prepare("UPDATE migration_media_map SET sha256=? WHERE product_id='fixture-a' AND source_file='fixture.png'").bind(item.sha256).run();
 });
 await pass("Unexpected target schema object blocks before data insertion",async()=>{
  await migrateCloud(failRuntime,migrations);
  await failRuntime.prepare("CREATE INDEX fixture_unreviewed ON product(name)").run();
  const snapshot=exportSnapshot(source,expected);
  const {runtime:staged}=quarantine(snapshot);
  const media=await inventory(staged,ref=>files.get(ref.ref));
  const forged=structuredClone(media.items);forged[0].objectKey="other-product/forged.png";
  await assert.rejects(()=>importShadow(failRuntime,staged,expected,migrations,forged,nonce,"runtime"),/media manifest checksum/);
  await assert.rejects(()=>importShadow(failRuntime,staged,expected,migrations,media.items,nonce,"runtime"),/schema object parity/);
  assert.equal((await query(failRuntime,"SELECT count(*) n FROM product"))[0].n,0);
  await failRuntime.prepare("DROP INDEX fixture_unreviewed").run();
 });
 await pass("Late target failure atomically rolls runtime data and triggers back; private staged R2 retry",async()=>{
  await migrateCloud(failRuntime,migrations);
  await failRuntime.prepare("CREATE TRIGGER fixture_fail_media BEFORE INSERT ON cloud_media BEGIN SELECT RAISE(ABORT,'fixture forced rollback'); END").run();
  const before=manifest(exportSnapshot(source,expected));
  await assert.rejects(()=>runFixtureMigration(args(source,failArchive,failRuntime,failBucket)));
  assert.equal((await query(failRuntime,"SELECT count(*) n FROM product"))[0].n,0);
  assert.equal((await query(failRuntime,"SELECT count(*) n FROM migration_snapshot"))[0].n,0);
  assert.equal((await query(failRuntime,"SELECT count(*) n FROM migration_media_map"))[0].n,0);
  assert.equal((await query(failRuntime,"SELECT count(*) n FROM sqlite_master WHERE type='trigger' AND name IN ('preview_step','attempt_started','attempt_finished')"))[0].n,3);
  assert.equal((await query(failRuntime,"SELECT count(*) n FROM prompt_versions"))[0].n,1);
  assert.deepEqual(manifest(await d1Snapshot(failArchive,expected)),before);
  assert.equal((await failBucket.list({prefix:"fixture-a/"})).objects.length,1); // don't delete private immutable objects blindly
  await failRuntime.prepare("DROP TRIGGER fixture_fail_media").run();
  const result=await runFixtureMigration(args(source,failArchive,failRuntime,failBucket));
  assert.equal(result.archiveStatus,"replay");assert.equal(result.runtimeStatus,"imported");assert.deepEqual(result.objects.written,[]);
  assert.deepEqual(manifest(exportSnapshot(source,expected)),before);
 });
 await pass("Existing mismatched object never overwritten and scoped media map explicit",async()=>{
  const media=await inventory(exportSnapshot(source,expected),ref=>files.get(ref.ref));
  const item=media.items[0];
  const prior=await failBucket.get(item.objectKey);
  assert.equal(prior.size,item.size);
  await failBucket.put(item.objectKey,new Uint8Array(item.size),{httpMetadata:{contentType:item.mime},customMetadata:{sha256:item.sha256,product:item.product}});
  await assert.rejects(()=>stageObjects(failBucket,media,nonce),/checksum mismatch/);
  assert.deepEqual(new Uint8Array(await (await failBucket.get(item.objectKey)).arrayBuffer()),new Uint8Array(item.size));
  // This is a disposable fixture bucket; no real R2 deletion or cleanup executed.
 });
 process.stdout.write(JSON.stringify({status:"PASS",checks:checks.length,sourceVersion:expected.version,sourceTables:Object.keys(expected.layout.columns).length},null,2)+"\n");
}finally{source?.close();await mf.dispose();}
