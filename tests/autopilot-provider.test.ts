import { test } from "node:test";
import assert from "node:assert/strict";
import { consultationEnvironment, consultationPreflight, consultOnce, type Evidence } from "../src/server/autopilot/provider-preflight";

const NOW = 1_000_000;
const fingerprint = "a".repeat(64);
const request = {id:"run1",provider:"claude",purpose:"planning",dry:true,prompt:"Synthetic consultation."} as const;
const valid: Evidence = { trusted:true,ownerVerified:true,invocationApproved:true,provider:"claude",
  allowedUntil:NOW+1_000,automationEntitled:true,duetFreeExhausted:true,noOverage:true,noFallback:true,isolatedTools:true,
  approvedAccount:"fixture-account",actualAccount:"fixture-account",approvedFingerprint:fingerprint,actualFingerprint:fingerprint,
  route:"subscription",auth:"ready",quota:"available",network:"ready",checkedAt:NOW-100,environmentNames:[] };

test("owner, runner, separate invocation authorization required; forged job flags do not count",()=>{
  for(const field of ["trusted","ownerVerified","invocationApproved"] as const)
    assert.equal(consultationPreflight(request,{...valid,[field]:false},NOW),"untrusted");
  assert.equal(consultationPreflight(request,valid,NOW),"ready");
  assert.equal(consultationPreflight(request,{...valid,duetFreeExhausted:false},NOW),"not-allowed");
});
test("provider role: Claude never implement, Codex consult/review only; live runs blocked",()=>{
  assert.equal(consultationPreflight({...request,purpose:"implement"} as never,valid,NOW),"not-allowed");
  assert.equal(consultationPreflight({...request,purpose:"design",provider:"codex"},valid,NOW),"not-allowed");
  assert.equal(consultationPreflight({...request,provider:"codex",purpose:"review"},{...valid,provider:"codex"},NOW),"ready");
  assert.equal(consultationPreflight({...request,dry:false} as never,valid,NOW),"not-allowed");
  assert.equal(consultationPreflight({...request,provider:"bad"} as never,valid,NOW),"not-allowed");
  assert.equal(consultationPreflight({...request,prompt:"v".repeat(66_000)},valid,NOW),"not-allowed");
});
test("stale proof, changed binary/config or account, and unknown permission fail closed",()=>{
  for (const change of [{checkedAt:NOW-300_001},{checkedAt:NOW+1},{allowedUntil:NOW},{actualFingerprint:"b".repeat(64)},
    {actualAccount:null},{provider:"codex"},{isolatedTools:false}] as Partial<Evidence>[])
    assert.equal(consultationPreflight(request,{...valid,...change},NOW),"needs-review");
});
test("unknown billing and fallback settings cannot authorize usage",()=>{
  for(const field of ["automationEntitled","noOverage","noFallback"] as const)
    assert.equal(consultationPreflight(request,{...valid,[field]:false},NOW),"billing");
  for(const route of ["api","gateway"] as const)
    assert.equal(consultationPreflight(request,{...valid,route},NOW),"billing");
  assert.equal(consultationPreflight(request,{...valid,route:"unknown"},NOW),"needs-review");
});
test("all credential/routing decoy names denied; environment only local approved fields",()=>{
  for(const name of ["ANTHROPIC_API_KEY","ANTHROPIC_AUTH_TOKEN","ANTHROPIC_PROFILE","CLAUDE_CODE_USE_FOUNDRY",
    "CLAUDE_CODE_OAUTH_TOKEN","OPENAI_API_KEY","OPENAI_IDENTITY_TOKEN_FILE","CODEX_API_KEY","CODEX_ACCESS_TOKEN",
    "HTTPS_PROXY","http_proxy","AWS_SESSION_TOKEN","NODE_OPTIONS","DYLD_LIBRARY_PATH"])
    assert.equal(consultationPreflight(request,{...valid,environmentNames:[name]},NOW),"billing");
  assert.deepEqual(consultationEnvironment({home:"/fixture/home",scratch:"/fixture/tmp",path:"/fixture/bin"}),
    {HOME:"/fixture/home",TMPDIR:"/fixture/tmp",PATH:"/fixture/bin",LANG:"en_US.UTF-8",TERM:"dumb"});
});
test("expired auth, known and unknown quota, offline/unknown connectivity",()=>{
  assert.equal(consultationPreflight(request,{...valid,auth:"expired"},NOW),"reauth");
  assert.equal(consultationPreflight(request,{...valid,quota:"exhausted"},NOW),"quota");
  assert.equal(consultationPreflight(request,{...valid,quota:"unknown"},NOW),"needs-review");
  assert.equal(consultationPreflight(request,{...valid,network:"offline"},NOW),"offline");
  assert.equal(consultationPreflight(request,{...valid,network:"unknown"},NOW),"offline");
});

type Deps = Parameters<typeof consultOnce>[2];
function fixture(evidence: Evidence = valid) {
  const counters = {claims:0,exe:0,finish:0,renew:0}, saved: unknown[]=[];
  const deps: Deps = {
    now:()=>NOW,
    evidence:async()=>evidence,
    claim:async (id,worker)=>{counters.claims++;return {id,worker,fence:1};},
    execute:async invocation=>{counters.exe++;assert.equal(invocation.provider,"claude");return {state:"ok",body:"Synthetic notes"};},
    renew:async()=>{counters.renew++;return {};},
    finish:async (_,result)=>{counters.finish++;saved.push(result);return {};},
  };
  return {counters,saved,deps};
}
test("known unavailable: zero claim, zero calls, no budget consumption",async()=>{
  for(const change of [{network:"offline"},{quota:"exhausted"},{quota:"unknown"},{auth:"expired"},{noOverage:false}] as Partial<Evidence>[]){
    const {deps,counters} = fixture({...valid,...change});
    const status=await consultOnce(request,"runner",deps);
    assert.equal(status.state,"waiting");
    assert.deepEqual(counters,{claims:0,exe:0,finish:0,renew:0});
  }
});
test("offline then eligible resumes queued job once via guarded claim",async()=>{
  const {deps,counters,saved}=fixture({...valid,network:"offline"});
  assert.equal((await consultOnce(request,"runner",deps)).state,"waiting");
  deps.evidence=async()=>valid;
  assert.deepEqual(await consultOnce(request,"runner",deps),{state:"recorded",calls:1,reason:null});
  assert.deepEqual(saved,[{body:"Synthetic notes"}]);
  assert.deepEqual(counters,{claims:1,exe:1,finish:1,renew:0});
});
test("account changes after claim: no actual inference, attempt marked waiting",async()=>{
  const {deps,counters,saved}=fixture();
  let calls=0;deps.evidence=async()=>++calls===1?valid:{...valid,auth:"expired"};
  assert.deepEqual(await consultOnce(request,"runner",deps),{state:"recorded",calls:0,reason:"reauth"});
  assert.equal(counters.exe,0);assert.deepEqual(saved,[{error:"reauth"}]);
});
test("claim loses race or probe throws: no call",async()=>{
  let {deps,counters}=fixture();
  deps.claim=async()=>null;
  assert.deepEqual(await consultOnce(request,"runner",deps),{state:"stale",calls:0});
  assert.equal(counters.exe,0);
  ({deps,counters}=fixture());deps.evidence=async()=>{throw Error("sensitive-decoy")};
  assert.deepEqual(await consultOnce(request,"runner",deps),{state:"waiting",calls:0,reason:"needs-review"});
  assert.equal(counters.claims,0);
});
test("provider quota after claim: no second call or fallback",async()=>{
  const {deps,counters,saved}=fixture();
  deps.execute=async()=>{counters.exe++;return {state:"quota"}};
  assert.deepEqual(await consultOnce(request,"runner",deps),{state:"recorded",calls:1,reason:"quota"});
  assert.equal(counters.exe,1);assert.deepEqual(saved,[{error:"quota"}]);
});
test("ambiguous provider result or thrown raw error returns fixed reason, never logs secrets",async()=>{
  const {deps,counters,saved}=fixture();
  deps.execute=async()=>{counters.exe++;throw Error("DECOY_KEY_dont_return")};
  assert.deepEqual(await consultOnce(request,"runner",deps),{state:"recorded",calls:1,reason:"failed"});
  assert.deepEqual(saved,[{error:"failed"}]);assert.equal(counters.exe,1);
});
test("renew failure cancels provider, stale fence cannot save output",async()=>{
  const {deps,counters,saved}=fixture();
  deps.renew=async()=>{counters.renew++;return null};
  deps.execute=async({signal})=>new Promise(resolve=>{
    counters.exe++;signal.addEventListener("abort",()=>resolve({state:"ambiguous"}),{once:true});
  });
  assert.deepEqual(await consultOnce(request,"runner",deps,2),{state:"stale",calls:1});
  assert.equal(counters.renew,1);assert.equal(counters.finish,0);assert.deepEqual(saved,[]);
});
test("fenced finish returns stale or unknown; no repeat provider call",async()=>{
  let {deps,counters}=fixture();deps.finish=async()=>null;
  assert.deepEqual(await consultOnce(request,"runner",deps),{state:"stale",calls:1});
  assert.equal(counters.exe,1);
  ({deps,counters}=fixture());deps.finish=async()=>{throw Error("lost response")};
  assert.deepEqual(await consultOnce(request,"runner",deps),{state:"unknown",calls:1});
  assert.equal(counters.exe,1);
});
test("malformed provider reply denied",async()=>{
  const {deps,saved}=fixture();deps.execute=async()=>null as never;
  assert.deepEqual(await consultOnce(request,"runner",deps),{state:"recorded",calls:1,reason:"failed"});
  assert.deepEqual(saved,[{error:"failed"}]);
});
test("invalid oversized model output denied",async()=>{
  const {deps,saved}=fixture();deps.execute=async()=>({state:"ok",body:"x".repeat(65_537)});
  assert.deepEqual(await consultOnce(request,"runner",deps),{state:"recorded",calls:1,reason:"failed"});
  assert.deepEqual(saved,[{error:"failed"}]);
});
