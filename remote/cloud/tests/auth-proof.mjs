import assert from "node:assert/strict";
import { generateKeyPairSync,sign,randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { Miniflare,convertV4MiniflareOptions } from "miniflare";
import authWorker from "../auth-worker.mjs";
import { authMigrations } from "../auth-schema.mjs";
import { migrateCloud,migrateLedger } from "../migration-ledger.mjs";
import { migrations } from "./migrate.mjs";

const checks=[];
async function pass(name,fn){await fn();checks.push(name);process.stdout.write("PASS "+name+"\n");}
const issuer="https://issuer.fixture.invalid",audience="tentacle-fixture-api",owner="fixture-owner";
const pair=generateKeyPairSync("rsa",{modulusLength:2048});
const other=generateKeyPairSync("rsa",{modulusLength:2048});
const kid="fixture-key-1";
const publicKey={...pair.publicKey.export({format:"jwk"}),kid,alg:"RS256",use:"sig",key_ops:["verify"]};
const bindings={CLOUD_AUTH_ENABLED:"1",AUTH_ISSUER:issuer,AUTH_AUDIENCE:audience,AUTH_OWNER_SUB:owner,AUTH_JWKS_JSON:JSON.stringify({keys:[publicKey]})};
const modules=names=>names.map(name=>({type:"ESModule",path:new URL("../"+name+".mjs",import.meta.url).pathname,contents:readFileSync(new URL("../"+name+".mjs",import.meta.url),"utf8")}));
const base={modulesRoot:new URL("../",import.meta.url).pathname,compatibilityDate:"2025-09-23"};
const mf=new Miniflare(convertV4MiniflareOptions({
 workers:[
  {...base,name:"auth",modules:modules(["auth-worker","auth-token","core"]),d1Databases:{AUTH_DB:"fixture-auth-db"},bindings},
  {...base,name:"api",modules:modules(["worker","access","content","media","core"]),d1Databases:{DB:"fixture-content-db"},r2Buckets:{MEDIA:"fixture-media"},serviceBindings:{AUTH:"auth"},bindings:{CLOUD_API_ENABLED:"1",CLOUD_WRITE_ENABLED:"1"}},
 ],d1Persist:false,r2Persist:false
}));
const now=Math.floor(Date.now()/1000);
function claims(jti=randomUUID(),overrides={}){
 return {iss:issuer,aud:audience,sub:owner,jti,iat:now-1,nbf:now-1,exp:now+240,...overrides};
}
function jwt(payload,{header={},key=pair.privateKey}={}){
 const head=Buffer.from(JSON.stringify({alg:"RS256",typ:"at+jwt",kid,...header})).toString("base64url");
 const body=Buffer.from(JSON.stringify(payload)).toString("base64url");
 return head+"."+body+"."+sign("RSA-SHA256",Buffer.from(head+"."+body),key).toString("base64url");
}
function req(token,product="fixture-a",options={}){
 return new Request(options.url??"https://tentacle-auth.internal/v1/authorize",{
  method:options.method??"POST",headers:{...(token?{authorization:"Bearer "+token}:{}),"content-type":"application/json",...options.headers},
  ...(options.method==="GET"?{}:{body:options.body??JSON.stringify({product})})
 });
}
try{
 await pass("Default AUTH unconfigured denies, no bearer or secret is disclosed",async()=>{
  const res=await authWorker.fetch(req("invalid"),{});
  assert.equal(res.status,503);assert.deepEqual(await res.json(),{error:"authorization unavailable"});
 });
 await mf.ready;
 const db=await mf.getD1Database("AUTH_DB","auth"),content=await mf.getD1Database("DB","api");
 const auth=await mf.getWorker("auth"),api=await mf.getWorker("api");
 await pass("Separate auth D1 schema and exact ledger idempotency",async()=>{
  await migrateLedger(db,authMigrations,"auth_schema_ledger");await migrateLedger(db,authMigrations,"auth_schema_ledger");
  assert.equal((await db.prepare("SELECT count(*) n FROM auth_schema_ledger").first()).n,1);
  await migrateCloud(content,migrations);
  const names=(await content.prepare("SELECT name FROM sqlite_master WHERE name LIKE 'auth_%'").all()).results;assert.equal(names.length,0);
 });
 await content.batch([
  content.prepare("INSERT INTO product(id,slug,name,folder_path,areas,created_at) VALUES('fixture-a','a','A','','[]',0),('fixture-b','b','B','','[]',0)"),
  content.prepare("INSERT INTO memory_item(id,product_id,part,text,evidence,created_at) VALUES('a-fact','fixture-a','context','Synthetic A','fixture',0),('b-fact','fixture-b','context','Synthetic B','fixture',0)")
 ]);
 const readerClaims=claims(),editorClaims=claims(),noneClaims=claims();
 const readerToken=jwt(readerClaims),editorToken=jwt(editorClaims),noneToken=jwt(noneClaims);
 const enroll=(p,device)=>db.prepare("INSERT INTO auth_token(jti,device_id,issuer,audience,kid,issued_at,expires_at) VALUES(?,?,?,?,?,?,?)").bind(p.jti,device,p.iss,p.aud,kid,p.iat,p.exp);
 await db.batch([
  db.prepare("INSERT INTO auth_device VALUES('device-read',?,NULL),('device-edit',?,NULL),('device-none',?,NULL)").bind(owner,owner,owner),
  db.prepare("INSERT INTO auth_product_grant VALUES('device-read','fixture-a','reader',NULL),('device-edit','fixture-a','editor',NULL),('device-edit','fixture-b','reader',NULL)"),
  enroll(readerClaims,"device-read"),enroll(editorClaims,"device-edit"),enroll(noneClaims,"device-none")
 ]);
 await pass("Signed owner token, enrolled device and scoped reader/editor grants",async()=>{
  const response=await auth.fetch(req(readerToken));assert.equal(response.status,200);
  const grant=await response.json();assert.equal(grant.subject,"device-read");assert.equal(grant.role,"reader");assert.equal(grant.product,"fixture-a");assert.ok(grant.expiresAt>Date.now()&&grant.expiresAt<Date.now()+60000);
  assert.equal((await auth.fetch(req(readerToken,"fixture-b"))).status,403);
  assert.equal((await auth.fetch(req(editorToken,"fixture-b"))).status,200);
  const list=await (await auth.fetch(req(editorToken,null))).json();assert.deepEqual(list.products,[{id:"fixture-a",role:"editor"},{id:"fixture-b",role:"reader"}]);
  assert.deepEqual((await (await auth.fetch(req(noneToken,null))).json()).products,[]);
  assert.equal((await auth.fetch(req(noneToken))).status,403);
 });
 await pass("Cryptographic tamper, wrong key, algorithm confusion and untrusted header rejected",async()=>{
  const [a,b,c]=readerToken.split(".");
  const mutated=Buffer.from(c,"base64url");mutated[0]^=1;
  const cases=[
   a+"."+b+"."+mutated.toString("base64url"),
   jwt(readerClaims,{key:other.privateKey}),
   jwt(readerClaims,{header:{alg:"none"}}),jwt(readerClaims,{header:{alg:"HS256"}}),
   jwt(readerClaims,{header:{kid:"unknown"}}),jwt(readerClaims,{header:{typ:"JWT"}}),
   jwt(readerClaims,{header:{jku:"https://example.invalid/key"}}),
   jwt(readerClaims,{header:{crit:["x"],x:"anything"}}),
   a+"=."+b+"."+c,a+"."+b+"."+c+".x",a+"."+b+"",
  ];
  for(const token of cases){const r=await auth.fetch(req(token));assert.equal(r.status,401);assert.deepEqual(await r.json(),{error:"unauthenticated"});}
 });
 await pass("Claims, dedicated audience, short lifetime and enrollment checked",async()=>{
  const cases=[
   claims(undefined,{iss:"https://other.fixture.invalid"}),claims(undefined,{aud:"other"}),claims(undefined,{aud:[audience]}),
   claims(undefined,{sub:"other-owner"}),claims(undefined,{exp:now-1}),claims(undefined,{nbf:now+60}),
   claims(undefined,{iat:now+60}),claims(undefined,{exp:now+901}),claims(undefined,{jti:"../../bad"}),claims(undefined,{iat:"1"}),
   claims(), // valid signature but not enrolled
  ];
  for(const payload of cases)assert.equal((await auth.fetch(req(jwt(payload)))).status,401);
  // Same JTI with changed expiry signed by issuer still not the enrolled token.
  assert.equal((await auth.fetch(req(jwt({...readerClaims,exp:readerClaims.exp+1})))).status,401);
 });
 await pass("Fail-closed malformed config / key material / endpoint and body",async()=>{
  const env={...bindings,AUTH_DB:db};
  for(const jwks of [{keys:[publicKey,publicKey]},{keys:[{...publicKey,d:"private-marker"}]},{keys:[{...publicKey,n:"AQ"}]}]){
   assert.equal((await authWorker.fetch(req(readerToken),{...env,AUTH_JWKS_JSON:JSON.stringify(jwks)})).status,503);
  }
  assert.equal((await auth.fetch(req(readerToken,"fixture-a",{url:"https://other.invalid/v1/authorize"}))).status,404);
  assert.equal((await auth.fetch(req(readerToken,"fixture-a",{method:"GET"}))).status,404);
  assert.equal((await auth.fetch(req(readerToken,"fixture-a",{body:'{"product":"fixture-a","actor":"fake"}'}))).status,400);
  assert.equal((await auth.fetch(req(readerToken,"fixture-a",{body:JSON.stringify({product:"z".repeat(70000)})}))).status,400);
  assert.equal((await auth.fetch(req(null,"fixture-a",{headers:{"cf-access-authenticated-user-email":"fake"}}))).status,401);
 });
 const apiReq=(path,token,method="GET",body)=>new Request("https://fixture.invalid"+path,{method,headers:{authorization:"Bearer "+token,"content-type":"application/json","idempotency-key":"fixture-key"},...(body?{body:JSON.stringify(body)}:{})});
 await pass("Real AUTH worker service binding gates actual candidate API with signed tokens",async()=>{
  const res=await api.fetch(apiReq("/v1/products",readerToken));assert.equal(res.status,200);assert.deepEqual((await res.json()).map(r=>r.id),["fixture-a"]);
  assert.equal((await api.fetch(apiReq("/v1/products/fixture-a/knowledge",readerToken))).status,200);
  assert.equal((await api.fetch(apiReq("/v1/products/fixture-b/knowledge",readerToken))).status,404);
  const body={id:"write-fixture",part:"context",text:"Synthetic",evidence:"fixture"};
  assert.equal((await api.fetch(apiReq("/v1/products/fixture-a/knowledge",readerToken,"POST",body))).status,403);
  assert.equal((await api.fetch(apiReq("/v1/products/fixture-a/knowledge",editorToken,"POST",body))).status,201);
  assert.equal((await api.fetch(apiReq("/v1/products/fixture-b/knowledge",editorToken,"POST",body))).status,403);
 });
 await pass("Per-product grant, token and device revocation immediately fail closed",async()=>{
  await db.prepare("UPDATE auth_product_grant SET revoked_at=1 WHERE device_id='device-edit' AND product_id='fixture-b'").run();
  assert.equal((await auth.fetch(req(editorToken,"fixture-b"))).status,403);
  assert.equal((await api.fetch(apiReq("/v1/products/fixture-b/knowledge",editorToken))).status,404);
  assert.deepEqual((await (await auth.fetch(req(editorToken,null))).json()).products,[{id:"fixture-a",role:"editor"}]);
  await db.prepare("UPDATE auth_token SET revoked_at=1 WHERE jti=?").bind(readerClaims.jti).run();
  assert.equal((await auth.fetch(req(readerToken))).status,401);
  assert.equal((await api.fetch(apiReq("/v1/products/fixture-a/knowledge",readerToken))).status,401);
  await db.prepare("UPDATE auth_device SET revoked_at=1 WHERE device_id='device-edit'").run();
  assert.equal((await auth.fetch(req(editorToken))).status,401);
  assert.equal((await api.fetch(apiReq("/v1/products",editorToken))).status,401);
 });
 await pass("Explicit pinned key rotation; removed key denied without fetching remote keys",async()=>{
  const secondKid="fixture-key-2",secondPublic={...other.publicKey.export({format:"jwk"}),kid:secondKid,alg:"RS256",use:"sig",key_ops:["verify"]};
  const fresh=claims(),signed=jwt(fresh,{key:other.privateKey,header:{kid:secondKid}});
  await db.batch([
   db.prepare("INSERT INTO auth_device VALUES('device-rotate',?,NULL)").bind(owner),
   db.prepare("INSERT INTO auth_product_grant VALUES('device-rotate','fixture-a','reader',NULL)"),
   db.prepare("INSERT INTO auth_token(jti,device_id,issuer,audience,kid,issued_at,expires_at) VALUES(?,?,?,?,?,?,?)").bind(fresh.jti,"device-rotate",issuer,audience,secondKid,fresh.iat,fresh.exp)
  ]);
  const rotated={...bindings,AUTH_DB:db,AUTH_JWKS_JSON:JSON.stringify({keys:[publicKey,secondPublic]})};
  assert.equal((await authWorker.fetch(req(signed),rotated)).status,200);
  assert.equal((await authWorker.fetch(req(signed),{...rotated,AUTH_JWKS_JSON:JSON.stringify({keys:[publicKey]})})).status,401);
  assert.equal((await authWorker.fetch(req(signed),{...rotated,AUTH_DB:{prepare:db.prepare}})).status,503);
 });
 await pass("No issuing, enrollment, public key dump, cookie, or token echo route",async()=>{
  for(const path of ["issue","enroll","login","rotate","jwks","token"])assert.equal((await auth.fetch(req(editorToken,"fixture-a",{url:"https://tentacle-auth.internal/v1/"+path}))).status,404);
  const response=await auth.fetch(req("bogus"));
  assert.ok(!(await response.text()).includes("bogus"));
 });
 process.stdout.write(JSON.stringify({status:"PASS",checks:checks.length},null,2)+"\n");
}finally{await mf.dispose();}
