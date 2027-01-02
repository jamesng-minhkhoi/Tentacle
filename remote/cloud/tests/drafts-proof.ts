import assert from "node:assert/strict";
import { Miniflare, convertV4MiniflareOptions } from "miniflare";
import { readFileSync } from "node:fs";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { createCloudClient, type Transport } from "../../../src/cli/cloud-client";
import { makeCloudCommands } from "../../../src/cli/cloud";
import { readCommand } from "../../../src/cli/command";
import { migrations } from "../../../src/server/db/schema";
import { migrateCloud, query } from "../migration-ledger.mjs";
const auth=async (req: Request)=>{
  const token=req.headers.get("authorization"),{product}=await req.json() as {product:string|null};
  const role=token==="Bearer editor-fixture"?"editor":token==="Bearer reader-fixture"?"reader":null;
  if(!role)return new Response(null,{status:401});
  if(product===null)return Response.json({subject:role,products:[{id:"fixture-a",role}],expiresAt:Date.now()+10000});
  if(product!=="fixture-a")return new Response(null,{status:403});
  return Response.json({subject:role,product,role,expiresAt:Date.now()+10000});
};
const mf=new Miniflare(convertV4MiniflareOptions({
  modulesRoot:new URL("../",import.meta.url).pathname,
  modules:["worker","access","content","media","core"].map(name=>({type:"ESModule",path:new URL("../"+name+".mjs",import.meta.url).pathname,contents:readFileSync(new URL("../"+name+".mjs",import.meta.url),"utf8")})),
  compatibilityDate:"2025-09-23",d1Databases:{DB:"fixture-drafts"},r2Buckets:{MEDIA:"fixture-media"},serviceBindings:{AUTH:auth},bindings:{CLOUD_API_ENABLED:"1",CLOUD_WRITE_ENABLED:"1"},d1Persist:false,r2Persist:false
}));
const requests: Request[]=[];
const transport:Transport=async req=>{requests.push(req);const res=await mf.dispatchFetch(req.url,{method:req.method,headers:req.headers,body:req.body?await req.text():undefined});return new Response(await res.arrayBuffer(),{status:res.status,headers:Object.fromEntries(res.headers.entries())});};
const make=(token:string)=>makeCloudCommands(async()=>createCloudClient({origin:"https://fixture.invalid",token,expiresAt:Date.now()+60000},transport));
const run=(args:string[],token="editor-fixture")=>{const cmd=make(token)["cloud drafts"],{words,values}=readCommand(cmd,args);return cmd.run(words,values);};
const create=["fixture-a","--action","create","--id","draft-1","--title","A title","--caption","Nội dung thật","--format","format-a","--language","vi","--hook","Useful hook"];
const apply=["--request-key","create-1","--apply"];
const dir=await mkdtemp(join(tmpdir(),"tentacle-cloud-import-"));
try{
  const db=await mf.getD1Database("DB");
  await migrateCloud(db,migrations);
  await db.batch([
    db.prepare("INSERT INTO product(id,slug,name,folder_path,areas,created_at) VALUES('fixture-a','fixture-a','A','','[]',0),('fixture-b','fixture-b','B','','[]',0)"),
    db.prepare("INSERT INTO format(id,name,type,example,why,has_image,source,created_at) VALUES('format-a','Question','reply','Example','Why',0,'fixture',0)"),
    db.prepare("INSERT INTO channel(id,organization_id,service,name,display_name,product_id,timezone,schedule) VALUES('c','org','threads','a','A','fixture-a','UTC','[]')")
  ]);
  const preview=await run(create);
  assert.equal((preview.data as {preview:boolean}).preview,true);
  assert.ok(requests.every(r=>r.method==="GET"));
  assert.equal((await query(db,"SELECT count(*) n FROM draft"))[0].n,0);
  await assert.rejects(()=>run([...create,"--apply"]),/request-key/);
  process.stdout.write("PASS dry-run only and explicit request key\n");
  await Promise.all([run([...create,...apply]),run([...create,...apply])]);
  assert.equal((await query(db,"SELECT count(*) n FROM draft"))[0].n,1);
  let [d]=await query(db,"SELECT * FROM draft WHERE id='draft-1'");
  assert.equal(d.format_name,"Question");assert.equal(d.language,"vi");assert.equal(d.hook,"Useful hook");assert.equal(d.channel_ids,"[]");
  await assert.rejects(()=>run([...create.map(x=>x==="Nội dung thật"?"different":x),...apply]),/Cloud request failed/);
  process.stdout.write("PASS real Worker CRUD create, metadata and idempotent conflict\n");
  const update=["fixture-a","--action","update","--id","draft-1","--title","Edited","--caption","Edited content","--request-key","upd-1","--apply"];
  await run(update);[d]=await query(db,"SELECT * FROM draft WHERE id='draft-1'");
  assert.equal(d.title,"Edited");assert.equal(d.language,"vi");assert.equal(d.format_name,"Question");
  assert.equal((await run(["fixture-a","--id","draft-1"])).data && (await run(["fixture-a"])).text.includes("Edited"),true);
  await assert.rejects(()=>run(update,"reader-fixture"),/authorization refused/);
  await assert.rejects(()=>run(["fixture-b"]),/not found or ambiguous/);
  process.stdout.write("PASS update preserves metadata; reader and cross-product denied\n");
  await db.prepare("INSERT INTO post(id,group_id,product_id,channel_id,title,caption,media,state,created_at) VALUES('sent','draft-1','fixture-a','c','Sent','Sent','[]','published',0)").run();
  await assert.rejects(()=>run(["fixture-a","--id","draft-1"]),/Cloud request failed/);
  await assert.rejects(()=>run([...update.slice(0,-2),"upd-2","--apply"]),/Cloud request failed/);
  const del=["fixture-a","--action","delete","--id","draft-1","--request-key","del-1","--apply"];
  await assert.rejects(()=>run(del),/Cloud request failed/);
  assert.equal((await query(db,"SELECT removed_at FROM draft WHERE id='draft-1'"))[0].removed_at,null);
  await db.prepare("UPDATE post SET state='cancelled' WHERE id='sent'").run();
  await run([...del.slice(0,-2),"del-2","--apply"]);await run([...del.slice(0,-2),"del-2","--apply"]);
  assert.ok((await query(db,"SELECT removed_at FROM draft WHERE id='draft-1'"))[0].removed_at);
  assert.equal((await query(db,"SELECT count(*) n FROM post"))[0].n,1);
  process.stdout.write("PASS published draft immutable; idempotent soft delete only\n");
  const bucket=await mf.getR2Bucket("MEDIA"),bytes=Buffer.from("synthetic visual bytes"),sha=createHash("sha256").update(bytes).digest("hex"),objectKey="fixture-a/"+sha+".png";
  await db.batch([
    db.prepare("INSERT INTO asset(id,product_id,kind,name,file,mime,width,height,source,created_at) VALUES('asset-fixture','fixture-a','image','Synthetic screenshot','fixture.png','image/png',1,1,'fixture',0),('asset-other','fixture-b','image','Other','other.png','image/png',1,1,'fixture',0),('asset-unverified','fixture-a','image','Unverified','unverified.png','image/png',1,1,'fixture',0),('asset-deleted','fixture-a','image','Deleted','deleted.png','image/png',1,1,'fixture',0)"),
    db.prepare("INSERT INTO cloud_media VALUES(?,?,?,?,?)").bind("asset-fixture","fixture-a",objectKey,sha,bytes.length),
    db.prepare("UPDATE asset SET removed_at=1 WHERE id='asset-deleted'")
  ]);
  await bucket.put(objectKey,bytes,{httpMetadata:{contentType:"image/png"},customMetadata:{sha256:sha,product:"fixture-a"}});
  const file=join(dir,"posts.json");
  const entry={key:"import-a",channels:[],language:"vi",format:"format-a",hook:"Hook",parts:[{text:"First",assets:[{id:"asset-fixture",alt:"Synthetic alt"}]},{text:"Second",assets:[{id:"asset-fixture"}]}]};
  const saveManifest=(posts:unknown[])=>writeFile(file,JSON.stringify({version:1,posts}),{mode:0o600});
  await saveManifest([entry,{key:"import-text",parts:[{text:"Text only"}]}]);
  const importArgs=["fixture-a","--action","import","--file",file];
  const beforeRequests=requests.length;
  const planned=await run(importArgs);
  assert.equal((planned.data as {preview:boolean}).preview,true);
  assert.ok(requests.slice(beforeRequests).every(r=>["GET","HEAD"].includes(r.method)));
  assert.equal((await query(db,"SELECT count(*) n FROM draft"))[0].n,1);
  await run([...importArgs,"--request-key","import-batch-1","--apply"]);
  await run([...importArgs,"--request-key","import-batch-1","--apply"]);
  const imported=(await query(db,"SELECT * FROM draft WHERE title='First'"))[0];
  assert.equal(imported.caption,"First");assert.equal(imported.format_name,"Question");
  assert.deepEqual(JSON.parse(imported.media),[{file:"fixture.png",mime:"image/png",width:1,height:1,alt:"Synthetic alt"}]);
  assert.deepEqual(JSON.parse(imported.more),[{text:"Second",media:[{file:"fixture.png",mime:"image/png",width:1,height:1,alt:"Synthetic screenshot"}]}]);
  assert.equal(imported.channel_ids,"[]");assert.equal(imported.joined,"[]");
  assert.equal((await query(db,"SELECT count(*) n FROM draft"))[0].n,3);
  process.stdout.write("PASS version-1 JSON preview + text and real mapped multipart attachments, replay and alt text\n");
  for(const id of ["asset-other","asset-unverified","asset-deleted"]){
    await saveManifest([{...entry,key:"bad-"+id,parts:[{text:"Bad",assets:[{id}]}]}]);
    await assert.rejects(()=>run([...importArgs,"--request-key","bad-import","--apply"]),/missing, removed, unverified/);
  }
  await saveManifest([{...entry,key:"raw-path",parts:[{text:"Bad",assets:[{id:"/tmp/unknown.png"}]}]}]);
  await assert.rejects(()=>run(importArgs));
  await saveManifest([{...entry,key:"bad-channel",channels:["c"]}]);
  await assert.rejects(()=>run(importArgs));
  await bucket.delete(objectKey);
  await saveManifest([{...entry,key:"missing-r2"}]);
  await assert.rejects(()=>run(importArgs),/Cloud request failed/);
  assert.equal((await query(db,"SELECT count(*) n FROM draft"))[0].n,3);
  process.stdout.write("PASS missing/cross-product/removed/unverified asset, raw path, channel and absent R2 all blocked\n");
  const direct=(body:unknown,key:string)=>mf.dispatchFetch("https://fixture.invalid/v1/products/fixture-a/drafts",{method:"POST",headers:{authorization:"Bearer editor-fixture","content-type":"application/json","idempotency-key":key},body:JSON.stringify(body)});
  const raw={id:"direct-bad",title:"Fixture",caption:"Fixture",parts:[{text:"Fixture",assets:[{id:"asset-other"}]}]};
  assert.equal((await direct(raw,"bad-direct")).status,404);
  assert.equal((await direct({...raw,parts:[{text:"Fixture",assets:[{id:"asset-fixture",file:"/tmp/chosen.png"}]}]},"bad-path")).status,400);
  assert.equal((await direct({...raw,parts:[{text:"Fixture",assets:[{id:"asset-deleted"}]}]},"bad-deleted")).status,404);
  const savedBody={id:imported.id,title:"First",caption:"First",language:"vi",formatName:"Question",hook:"Hook",parts:entry.parts};
  const originalKey=createHash("sha256").update(JSON.stringify(["import-batch-1","import-a"])).digest("hex");
  assert.equal((await direct(savedBody,originalKey)).status,201);
  assert.equal((await query(db,"SELECT count(*) n FROM draft"))[0].n,3);
  process.stdout.write("PASS direct API attachment scope, raw-path rejection and committed replay despite subsequent R2 deletion\n");
}finally{await mf.dispose();await rm(dir,{recursive:true,force:true});}
