import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Miniflare,convertV4MiniflareOptions } from 'miniflare';
import { fixture } from './fixtures.mjs';
import { migrations,hash,ident,query,migrateD1,orderedTables,snapshotSqlite,snapshotD1,manifest,validateSnapshot,importArchive } from './migrate.mjs';
const mf=new Miniflare(convertV4MiniflareOptions({
 modules:true,script:'export default {fetch(){return new Response("Synthetic archive is inert",{status:503})}}',
 compatibilityDate:'2025-09-23',d1Databases:{DB:'schema-archive',FAIL:'schema-failed-import',OLD:'legacy-conversion'},r2Buckets:{MEDIA:'schema-synthetic-media'},d1Persist:false,r2Persist:false
}));
let source;
const checks=[];
const pass=async(name,fn)=>{await fn();checks.push(name);process.stdout.write('PASS '+name+'\n')};
try{
 await mf.ready;
 const db=await mf.getD1Database('DB'),failDB=await mf.getD1Database('FAIL'),oldDB=await mf.getD1Database('OLD'), bucket=await mf.getR2Bucket('MEDIA');
 source=fixture();const snap=snapshotSqlite(source),expected=manifest(snap);
 await pass('Pinned exact 12 source migrations; resume and replay ledger',async()=>{
  assert.equal(migrations.length,12);
  const first=await migrateD1(db,5);assert.equal(first.length,5);
  const done=await migrateD1(db);assert.equal(done.length,12);
  assert.deepEqual(await migrateD1(db),done);
  assert.deepEqual(done.map(r=>r.digest),migrations.map(hash));
 });
 await pass('D1 rejects changed migration ledger, failed batch keeps prior state',async()=>{
  await migrateD1(failDB,1);
  await failDB.prepare("UPDATE schema_ledger SET digest='changed' WHERE version=1").run();
  await assert.rejects(()=>migrateD1(failDB),/ledger drift/);
  await failDB.prepare('UPDATE schema_ledger SET digest=? WHERE version=1').bind(hash(migrations[0])).run();
  await assert.rejects(()=>failDB.batch([failDB.prepare('CREATE TABLE doomed(id TEXT)'),failDB.prepare('INSERT INTO setting VALUES(NULL,NULL)')]));
  assert.equal((await query(failDB,"SELECT count(*) n FROM sqlite_master WHERE name='doomed'"))[0].n,0);
  assert.equal((await query(failDB,'SELECT count(*) n FROM schema_ledger'))[0].n,1);
  await migrateD1(failDB);
 });
 await pass('27 source tables, all column/PK/default/FK plus index and trigger DDL parity',async()=>{
  const sourceObjects=source.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY type,name").all();
  const target=await query(db,"SELECT type,name,tbl_name,sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND name<>'schema_ledger' AND tbl_name NOT LIKE '_cf_%' ORDER BY type,name");
  const clean=rows=>rows.filter(r=>orderedTables.includes(r.tbl_name)).map(r=>[r.type,r.name,r.tbl_name,r.sql.replace(/\s+/g,' ').trim()]);
  assert.equal(sourceObjects.filter(r=>r.type==='table').length,27);
  assert.deepEqual(clean(target),clean(sourceObjects));
  for(const name of orderedTables){
   for(const pragma of ['table_info','foreign_key_list','index_list']){
    const q='PRAGMA '+pragma+'('+ident(name)+')';
    const lhs=source.prepare(q).all().map(r=>Object.entries(r));
    const rhs=(await query(db,q)).map(r=>Object.entries(r));
    // D1 API row-key enumeration order isn't guaranteed. Compare sorted pairs and rows.
    const norm=rows=>rows.map(r=>JSON.stringify(r.sort(([a],[b])=>a.localeCompare(b)))).sort();
    assert.deepEqual(norm(rhs),norm(lhs),name+' '+pragma);
   }
  }
 });
 await pass('D1 historical upgrades preserve v2 fixture and #11 defaults/backfills',async()=>{
  await migrateD1(oldDB,2);
  await oldDB.batch([
   oldDB.prepare("INSERT INTO product(id,slug,name,folder_path,areas,created_at) VALUES('legacy','legacy','Fixture','','[\"growth\"]',0)"),
   oldDB.prepare("INSERT INTO memory_item(id,product_id,part,text,evidence,created_at) VALUES('starter:legacy:threads:evening','legacy','taste','Original','fixture',0),('voice','legacy','taste','Never use: bad','fixture',0),('hook','legacy','pick','Hook','fixture',0)"),
   oldDB.prepare("INSERT INTO format(id,name,type,example,why,has_image,source,created_at) VALUES('fm','Fixture','reply','Example','Test',0,'fixture',0)")
  ]);
  await migrateD1(oldDB,11);
  const [p]=await query(oldDB,'SELECT areas,languages,knowledge_kind FROM product');
  assert.deepEqual(JSON.parse(p.areas),['posts','website','mobile']);assert.deepEqual(JSON.parse(p.languages),['en']);assert.equal(p.knowledge_kind,'app');
  const items=await query(oldDB,'SELECT id,part,channel,hours FROM memory_item ORDER BY id');
  assert.equal(items.find(r=>r.id==='voice').part,'voice');assert.equal(items.find(r=>r.id==='hook').channel,'threads');assert.deepEqual(JSON.parse(items.find(r=>r.id.startsWith('starter:')).hours),{from:'18:00',to:'21:00',zone:null});
  assert.equal((await query(oldDB,'SELECT channel,edited FROM format'))[0].channel,'threads');
  await migrateD1(oldDB);assert.equal((await query(oldDB,'SELECT count(*) n FROM prompt_versions'))[0].n,1);
 });
 await pass('Unknown settings, bad JSON and orphan app references fail before import',async()=>{
  const bad=structuredClone(snap);bad.setting.rows.push(['stand-in:fixture','synthetic credential-like marker']);
  assert.throws(()=>validateSnapshot(bad),/unclassified setting/);
  const orphan=structuredClone(snap);orphan.asset.rows[0][orphan.asset.columns.indexOf('product_id')]='missing';
  assert.throws(()=>validateSnapshot(orphan),/missing product/);
  const broken=structuredClone(snap);broken.draft.rows[0][broken.draft.columns.indexOf('media')]='{';
  assert.throws(()=>validateSnapshot(broken));
  assert.equal((await query(db,'SELECT count(*) n FROM product'))[0].n,0);
 });
 await pass('Failed archive import rolls back data, trigger removal and marker',async()=>{
  const bad=structuredClone(snap);
  // A constraint violation late in import: FK deliberately not validated by app-level preflight.
  bad.outward_actions.rows[0][bad.outward_actions.columns.indexOf('run_id')]='invalid-approval';
  await assert.rejects(()=>importArchive(failDB,bad));
  assert.equal((await query(failDB,'SELECT count(*) n FROM product'))[0].n,0);
  assert.equal((await query(failDB,'SELECT count(*) n FROM prompt_versions'))[0].n,1);
  assert.equal((await query(failDB,"SELECT count(*) n FROM sqlite_master WHERE type='trigger'"))[0].n,3);
  assert.equal((await query(failDB,'SELECT count(*) n FROM snapshot_ledger'))[0].n,0);
 });
 await pass('Archive import exact per-table digest/count parity including tombstones, deprecated data, unknown nullable fields',async()=>{
  assert.equal(await importArchive(db,snap),'imported');
  const result=manifest(await snapshotD1(db));assert.deepEqual(result,expected);
  assert.deepEqual(await query(db,'PRAGMA foreign_key_check'),[]);
  assert.equal(source.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  const languages=await query(db,'SELECT id,language FROM post ORDER BY id');assert.deepEqual(languages.map(r=>r.language),['vi',null,'ja']);
  assert.equal((await query(db,"SELECT removed_at FROM draft WHERE id='d1'"))[0].removed_at,42);
  assert.equal((await query(db,'SELECT count(*) n FROM remix_session'))[0].n,1);
  assert.equal((await query(db,'SELECT count(*) n FROM run_steps'))[0].n,2);
 });
 await pass('Archive exact replay no mutation; changed snapshot and destination drift rejected',async()=>{
  assert.equal(await importArchive(db,snap),'replay');
  const changed=structuredClone(snap);changed.product.rows[0][changed.product.columns.indexOf('name')]='New';
  await assert.rejects(()=>importArchive(db,changed),/snapshot digest conflict/);
  assert.equal(manifest(await snapshotD1(db)).digest,expected.digest);
  await db.prepare("UPDATE product SET name='tampered' WHERE id='fixture-a'").run();
  await assert.rejects(()=>importArchive(db,snap),/destination drift/);
  await db.prepare('UPDATE product SET name=? WHERE id=?').bind('Tiếng Việt','fixture-a').run();
  assert.equal(await importArchive(db,snap),'replay');
 });
 await pass('Archive is disconnected from runtime; active/queued source history cannot execute',async()=>{
  const r=await mf.dispatchFetch('http://fixture.invalid/v1/products/fixture-a/jobs/claim',{method:'POST'});
  assert.equal(r.status,503);
  assert.equal((await query(db,"SELECT state FROM autopilot_runs WHERE id='run2'"))[0].state,'queued');
  assert.equal(manifest(await snapshotD1(db)).digest,expected.digest);
 });
 await pass('Constraints and triggers restored in disposable test DB',async()=>{
  assert.equal(await importArchive(failDB,snap),'imported');
  await assert.rejects(()=>failDB.prepare("INSERT INTO autopilots(id,product_id,recipe,zone,at_time,budget) VALUES('bad','missing','fixture','UTC','09:00',2)").run());
  await assert.rejects(()=>failDB.prepare("INSERT INTO knowledge_topic VALUES('dup','fixture-a','synthetic',NULL)").run());
  await assert.rejects(()=>failDB.prepare("INSERT INTO autopilot_runs(id,job,slot,budget) VALUES('dup','ap1',3,2)").run());
  await failDB.prepare("UPDATE autopilot_runs SET fence=1,state='running',worker='fixture-runner',expires=10 WHERE id='run2'").run();
  assert.equal((await query(failDB,"SELECT count(*) n FROM step_attempts WHERE run_id='run2'"))[0].n,1);
 });
 // Explicit media mapping retains the original DB checksum and separates archive from app routing.
 await pass('Synthetic media manifest enumerates fake references, byte checksum parity and missing reference rejection',async()=>{
  const rows=name=>snap[name].rows.map(r=>Object.fromEntries(snap[name].columns.map((k,i)=>[k,r[i]])));
  const refs=new Set();
  const add=(product,file)=>{assert(/^[a-zA-Z0-9_-]+\.(png|jpg|webp|mp4|mov)$/.test(file));refs.add(product+'/'+file)};
  for(const a of rows('asset'))if(a.file)add(a.product_id,a.file);
  for(const n of ['draft','post'])for(const r of rows(n)){
   for(const m of JSON.parse(r.media))if(m.file)add(r.product_id,m.file);
   for(const part of JSON.parse(r.more))for(const m of part.media??[])if(m.file)add(r.product_id,m.file);
  }
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMB/ax1M3sAAAAASUVORK5CYII=','base64');
  const bytes=new Map([['fixture-a/fixture.png',png]]);
  const makeManifest=()=>[...refs].sort().map(ref=>{const data=bytes.get(ref);assert(data,'missing fixture media');const digest=createHash('sha256').update(data).digest('hex');return {ref,key:ref.split('/')[0]+'/'+digest+'.png',sha256:digest,size:data.length}});
  const media=makeManifest();assert.equal(media.length,1);
  for(const item of media){await bucket.put(item.key,bytes.get(item.ref),{httpMetadata:{contentType:'image/png'},customMetadata:{sha256:item.sha256}});const obj=await bucket.get(item.key);assert.equal(obj.size,item.size);assert.equal(createHash('sha256').update(Buffer.from(await obj.arrayBuffer())).digest('hex'),item.sha256)}
  bytes.clear();assert.throws(makeManifest,/missing fixture media/);
  assert.equal(manifest(await snapshotD1(db)).digest,expected.digest);
  process.stdout.write('MEDIA_MANIFEST '+JSON.stringify(media)+'\n');
 });
 process.stdout.write('MANIFEST '+JSON.stringify(expected)+'\n');
 process.stdout.write(JSON.stringify({result:'PASS',checks:checks.length,tables:orderedTables.length,rows:Object.values(expected.tables).reduce((n,x)=>n+x.rows,0),manifest:expected.digest,scope:'synthetic SQLite vs Miniflare local D1/R2 archive only'},null,2)+'\n');
}finally{source?.close();await mf.dispose()}
