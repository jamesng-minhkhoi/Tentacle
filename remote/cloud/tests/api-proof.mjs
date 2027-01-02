import assert from "node:assert/strict";
import { Miniflare,convertV4MiniflareOptions } from "miniflare";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import worker from "../worker.mjs";
import { guard,mutate } from "../core.mjs";
import { migrations } from "./migrate.mjs";
import { migrateCloud } from "../migration-ledger.mjs";
const checks=[];
async function pass(name,fn){await fn();checks.push(name);process.stdout.write("PASS "+name+"\n");}
// Fixture auth **only in test**. Never imported by the candidate worker.
const actors=new Map([["opaque-test-a",["fixture-a","fixture-editor","editor"]],["opaque-test-read",["fixture-a","fixture-reader","reader"]],["opaque-test-b",["fixture-b","fixture-beta","editor"]]]);
async function fixtureAuth(req){
 const actor=actors.get(req.headers.get("authorization")?.slice(7));
 if(!actor)return new Response(null,{status:401});
 const {product}=await req.json();
 if(product===null)return Response.json({subject:actor[1],products:[{id:actor[0],role:actor[2]}],expiresAt:Date.now()+10000});
 if(product!==actor[0])return new Response(null,{status:403});
 return Response.json({subject:actor[1],product:actor[0],role:actor[2],expiresAt:Date.now()+10000});
}
const mf=new Miniflare(convertV4MiniflareOptions({
 modulesRoot:new URL("../",import.meta.url).pathname,modules:["worker","access","content","media","core"].map(name=>({type:"ESModule",path:new URL("../"+name+".mjs",import.meta.url).pathname,contents:readFileSync(new URL("../"+name+".mjs",import.meta.url),"utf8")})),
 compatibilityDate:"2025-09-23",d1Databases:{DB:"fixture-cloud-db"},r2Buckets:{MEDIA:"fixture-cloud-media"},
 serviceBindings:{AUTH:fixtureAuth},bindings:{CLOUD_API_ENABLED:"1",CLOUD_WRITE_ENABLED:"1"},d1Persist:false,r2Persist:false
}));
try{
 await pass("Default locked and no DB/auth call before configured gate",async()=>{
  const q=new Request("https://fixture.invalid/v1/products/fixture-a/knowledge");
  assert.equal((await worker.fetch(q,{})).status,503);
  assert.equal((await worker.fetch(q,{CLOUD_API_ENABLED:"1",DB:{},MEDIA:{}})).status,503);
  let called=0;
  const AUTH={fetch:async()=>{called++;return Response.json({});}};
  assert.equal((await worker.fetch(q,{DB:{},MEDIA:{},AUTH})).status,503);assert.equal(called,0);
 });
 await mf.ready;
 const db=await mf.getD1Database("DB"),bucket=await mf.getR2Bucket("MEDIA");
 await pass("Full actual schema and additive cloud ledger replay",async()=>{
  await migrateCloud(db,migrations);await migrateCloud(db,migrations);
  assert.equal((await db.prepare("SELECT count(*) n FROM schema_ledger").first()).n,12);
  assert.equal((await db.prepare("SELECT count(*) n FROM cloud_schema_ledger").first()).n,1);
 });
 await db.batch([
  db.prepare("INSERT INTO product(id,slug,name,folder_path,areas,created_at) VALUES('fixture-a','fixture-a','A','','[]',0),('fixture-b','fixture-b','B','','[]',0)"),
  db.prepare("INSERT INTO memory_item(id,product_id,part,text,evidence,created_at) VALUES('b-only','fixture-b','rule','B only','test',0)"),
  db.prepare("INSERT INTO format(id,name,type,example,why,has_image,source,created_at) VALUES('format','Shared','reply','Example','Test',0,'fixture',0)")
 ]);
 const call=(product,path,{method="GET",token="opaque-test-a",body,key,headers={}}={})=>{
  if(token)headers.authorization="Bearer "+token;
  if(key)headers["idempotency-key"]=key;
  if(body!==undefined){headers["content-type"]="application/json";body=JSON.stringify(body);}
  return mf.dispatchFetch("https://fixture.invalid/v1/products/"+product+"/"+path,{method,headers,body});
 };
 await pass("Real-boundary route auth only; spoof headers do not grant access",async()=>{
  assert.equal((await call("fixture-a","knowledge",{token:null,headers:{"x-tentacle-remote":"1","cf-access-authenticated-user-email":"spoof"}})).status,401);
  assert.equal((await call("fixture-b","knowledge")).status,404);
  assert.equal((await call("fixture-b","knowledge",{token:"opaque-test-b"})).status,200);
  assert.equal((await call("fixture-a","knowledge/b-only")).status,404);
  assert.equal((await call("fixture-a","knowledge",{method:"POST",token:"opaque-test-read",key:"key",body:{id:"no",part:"rule",text:"no",evidence:"fixture"}})).status,403);
 });
 await pass("Write gate and malformed/expired auth response fail closed",async()=>{
  const req=new Request("https://fixture.invalid/v1/products/fixture-a/knowledge",{method:"POST",headers:{authorization:"Bearer opaque-test-a"}});
  const testEnv={CLOUD_API_ENABLED:"1",DB:db,MEDIA:bucket,AUTH:{fetch:fixtureAuth}};
  assert.equal((await worker.fetch(req,testEnv)).status,403);
  assert.equal((await worker.fetch(req,{...testEnv,AUTH:{fetch:async()=>Response.json({subject:"fake",product:"fixture-a",role:"editor",expiresAt:0})}})).status,404);
  assert.equal((await worker.fetch(req,{...testEnv,AUTH:{fetch:async()=>{throw Error("private");}}})).status,503);
 });
 await pass("Knowledge CRUD exact replay, cross-product conflict and 12 concurrent writes",async()=>{
  const body={id:"k1",part:"rule",text:"Lời chào",evidence:"synthetic"};
  const post=()=>call("fixture-a","knowledge",{method:"POST",key:"k1",body});
  const replies=await Promise.all(Array.from({length:12},post));
  assert.ok(replies.every(r=>r.status===201));
  assert.equal((await db.prepare("SELECT count(*) n FROM memory_item WHERE id='k1'").first()).n,1);
  assert.equal((await db.prepare("SELECT count(*) n FROM cloud_request_log WHERE request_key='k1'").first()).n,1);
  assert.equal((await call("fixture-a","knowledge",{method:"POST",key:"k1",body:{...body,text:"new"}})).status,409);
  assert.equal((await call("fixture-a","knowledge/k1",{method:"PATCH",key:"patch",body:{part:"rule",text:"Sửa",evidence:"fixture"}})).status,200);
  assert.equal((await call("fixture-b","knowledge/k1",{method:"DELETE",token:"opaque-test-b",key:"del"})).status,409);
  assert.equal((await (await call("fixture-a","knowledge/k1")).json()).text,"Sửa");
  assert.equal((await call("fixture-a","knowledge/k1",{method:"DELETE",key:"del"})).status,200);
  assert.equal((await call("fixture-a","knowledge/k1",{method:"DELETE",key:"del"})).status,200);
  assert.equal((await call("fixture-a","knowledge/k1")).status,404);
 });
 await pass("Draft write preserves fields outside narrow candidate patch",async()=>{
  const body={id:"d1",title:"Fixture",caption:"Text"};
  assert.equal((await call("fixture-a","drafts",{method:"POST",key:"d1",body})).status,201);
  await db.prepare("UPDATE draft SET language='vi',hook='fixture-hook',more='[{\"text\":\"more\"}]' WHERE id='d1'").run();
  assert.equal((await call("fixture-a","drafts/d1",{method:"PATCH",key:"dpatch",body:{title:"Updated",caption:"Updated"}})).status,200);
  const draft=await (await call("fixture-a","drafts/d1")).json();
  assert.equal(draft.language,"vi");assert.equal(draft.hook,"fixture-hook");assert.equal(draft.more,'[{"text":"more"}]');
  assert.equal((await call("fixture-a","formats")).status,200);
  assert.equal((await call("fixture-a","formats/format",{method:"DELETE",key:"x"})).status,404);
 });
 await pass("Private media map and exact GET/HEAD/range; upload disabled",async()=>{
  const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMB/ax1M3sAAAAASUVORK5CYII=","base64");
  const sha=createHash("sha256").update(png).digest("hex"),key="fixture-a/"+sha+".png";
  await bucket.put(key,png,{customMetadata:{sha256:sha}});
  await db.batch([
   db.prepare("INSERT INTO asset(id,product_id,kind,name,file,mime,width,height,source,created_at) VALUES('asset','fixture-a','image','Fixture','old-local.png','image/png',1,1,'fixture',0)"),
   db.prepare("INSERT INTO cloud_media VALUES(?,?,?,?,?)").bind("asset","fixture-a",key,sha,png.length)
  ]);
  const metadata=await (await call("fixture-a","assets/asset/meta")).json();assert.equal(metadata.media_sha256,sha);assert.equal(metadata.media_size,png.length);assert.equal(metadata.file,undefined);
  const get=await call("fixture-a","assets/asset");assert.equal(get.status,200);assert.deepEqual(Buffer.from(await get.arrayBuffer()),png);
  const head=await call("fixture-a","assets/asset",{method:"HEAD"});assert.equal(head.status,200);assert.equal(head.headers.get("content-length"),String(png.length));
  const suffix=await call("fixture-a","assets/asset",{headers:{range:"bytes=-8"}});assert.equal(suffix.status,206);assert.deepEqual(Buffer.from(await suffix.arrayBuffer()),png.subarray(-8));
  assert.equal((await call("fixture-a","assets/asset",{headers:{range:"bytes=0-1,3-5"}})).status,416);
  assert.equal((await call("fixture-b","assets/asset",{token:"opaque-test-b"})).status,404);
  assert.equal((await call("fixture-a","assets/asset",{method:"PUT"})).status,404);
  assert.equal((await call("fixture-a","assets/asset/meta",{method:"PATCH",key:"meta",body:{name:"Updated",text:null}})).status,200);
  assert.equal((await call("fixture-a","assets/asset",{method:"DELETE",key:"delete"})).status,200);
  assert.equal((await call("fixture-a","assets/asset")).status,404);
  assert.ok(await bucket.head(key));
 });
 await pass("Shared catalog explicit projection hides future columns and other product use row",async()=>{
  await db.batch([
   db.prepare("ALTER TABLE place ADD COLUMN fixture_hidden TEXT"),
   db.prepare("INSERT INTO place(id,name,url,region,kind,cost,barrier,fits,priority,verified,fixture_hidden) VALUES('p','Fixture','https://example.invalid/','fixture','group','free','open','[]',1,'fixture','hidden')"),
   db.prepare("INSERT INTO place_use(place_id,product_id,state,link,updated_at) VALUES('p','fixture-b','recorded','https://example.invalid/b',0)")
  ]);
  const a=(await (await call("fixture-a","places")).json())[0];
  const b=(await (await call("fixture-b","places",{token:"opaque-test-b"})).json())[0];
  assert.equal(a.fixture_hidden,undefined);assert.equal(a.link,null);assert.equal(b.link,"https://example.invalid/b");
 });
 await pass("Atomic mutation guard rejects product removed after authentication",async()=>{
  await db.prepare("UPDATE product SET removed_at=1 WHERE id='fixture-b'").run();
  const req=new Request("https://fixture.invalid/v1/products/fixture-b/knowledge",{method:"POST",headers:{"idempotency-key":"stale-product"}});
  const staleContext={product:"fixture-b",actor:"fixture-beta"};
  const result=await mutate(req,{DB:db},staleContext,["stale"],"INSERT INTO memory_item(id,product_id,part,text,evidence,created_at) SELECT ?,?,?,?,?,? WHERE "+guard+" ON CONFLICT DO NOTHING",["stale","fixture-b","rule","synthetic","fixture",0],{id:"stale"},201);
  assert.equal(result.status,409);
  assert.equal((await db.prepare("SELECT count(*) n FROM memory_item WHERE id='stale'").first()).n,0);
 });
 await pass("Product discovery grant only; no local path or ungranted products disclosed",async()=>{
  const res=await mf.dispatchFetch("https://fixture.invalid/v1/products",{headers:{authorization:"Bearer opaque-test-a"}});
  assert.equal(res.status,200);
  const list=await res.json();assert.deepEqual(list.map(r=>r.id),["fixture-a"]);
  assert.equal(list[0].folder_path,undefined);assert.equal(list[0].repo_url,undefined);
  assert.equal((await mf.dispatchFetch("https://fixture.invalid/v1/products",{method:"POST",headers:{authorization:"Bearer opaque-test-a"}})).status,404);
  assert.equal((await mf.dispatchFetch("https://fixture.invalid/v1/products")).status,401);
  const request=new Request("https://fixture.invalid/v1/products",{headers:{authorization:"Bearer opaque-test-a"}});
  const malformed={CLOUD_API_ENABLED:"1",DB:db,MEDIA:bucket,AUTH:{fetch:async()=>Response.json({subject:"actor",products:[{id:"fixture-a",role:"editor"},{id:"fixture-a",role:"editor"}],expiresAt:Date.now()+10000})}};
  assert.equal((await worker.fetch(request,malformed)).status,404);
 });
 await pass("Cursor traverses 250 scoped rows without truncation; topics and invalid query",async()=>{
  const statements=Array.from({length:250},(_,i)=>db.prepare("INSERT INTO memory_item(id,product_id,part,text,evidence,created_at) VALUES(?,?,'rule','synthetic','fixture',?)").bind("page"+String(i).padStart(3,"0"),"fixture-a",i));
  for(let i=0;i<statements.length;i+=40)await db.batch(statements.slice(i,i+40));
  await db.batch([
   db.prepare("INSERT INTO knowledge_topic VALUES('topic-a','fixture-a','A only',NULL)"),
   db.prepare("INSERT INTO knowledge_topic VALUES('topic-b','fixture-b','B only',NULL)")
  ]);
  let cursor=null;
  const ids=[];
  do{
   const response=await call("fixture-a","knowledge?limit=100"+(cursor?"&cursor="+encodeURIComponent(cursor):""));
   assert.equal(response.status,200);const result=await response.json();
   ids.push(...result.items.map(r=>r.id));cursor=result.nextCursor;
  }while(cursor);
  assert.equal(ids.length,250);assert.equal(new Set(ids).size,250);
  assert.equal((await call("fixture-a","knowledge?limit=101")).status,400);
  assert.equal((await call("fixture-a","knowledge?limit=2&cursor=../../x")).status,400);
  const custom=await (await call("fixture-a","topics?limit=100")).json();assert.deepEqual(custom.items.map(r=>r.id),["topic-a"]);
 });
 await pass("No production job, provider, posting, migration endpoint or credential route",async()=>{
  for(const path of ["jobs","jobs/run/claim","provider","migration","settings","credentials"])assert.equal((await call("fixture-a",path,{method:"POST",key:"no"})).status,404);
 });
 process.stdout.write(JSON.stringify({status:"PASS",checks:checks.length},null,2)+"\n");
}finally{await mf.dispose();}
