import { objects } from "./schema.mjs";
const object=v=>v&&typeof v==="object"&&!Array.isArray(v);
const builtInTopics=new Set(["about","audience","features","price","never","quotes","problem","buyers","proof","play","world","contents"]);
const label=name=>Error("invalid reference: "+name);
const json=(v,name)=>{try{return JSON.parse(v);}catch{throw label(name+" JSON");}};
const array=(v,name)=>{const data=json(v,name);if(!Array.isArray(data))throw label(name+" array");return data;};
const optionalArray=(v,name)=>v===null?[]:array(v,name);
const index=(s,name,key="id")=>new Map(objects(s,name).map(r=>[r[key],r]));
function requireRef(rows,id,name,product){
 const r=rows.get(id);
 if(!r||product!==undefined&&r.product_id!==product)throw label(name);
 return r;
}
function optionalRef(rows,id,name,product){if(id!==null)requireRef(rows,id,name,product);}
function requireChannel(channels,id,product,name){
 const row=requireRef(channels,id,name);
 // Current unassigned or historically reassigned channels need explicit owner reconciliation.
 if(row.product_id!==product)throw label(name+" product");
}
function refsFor(s){
 return Object.fromEntries(["product","channel","asset","memory_item","format","remix_session","draft","post","knowledge_topic","place","batch","autopilots","autopilot_runs","artifacts","approvals"].map(name=>[name,index(s,name,name==="artifacts"||name==="approvals"?"run_id":"id")]));
}
function ownerRows(s,refs){
 for(const table of ["asset","memory_item","draft","post","search_day","knowledge_topic","place_use","batch","autopilots","remix_session"])for(const r of objects(s,table))requireRef(refs.product,r.product_id,table+" product");
 for(const r of objects(s,"channel"))optionalRef(refs.product,r.product_id,"channel product");
}
function validateAssets(s,r){
 for(const a of objects(s,"asset")){
  optionalRef(r.asset,a.version_of,"asset version",a.product_id);
  let current=a,seen=new Set();
  while(current.version_of!==null){
   if(seen.has(current.id))throw label("asset version cycle");
   seen.add(current.id);current=requireRef(r.asset,current.version_of,"asset version",a.product_id);
  }
 }
 for(const p of objects(s,"product"))optionalRef(r.asset,p.icon_asset_id,"legacy product icon",p.id);
 for(const a of [...objects(s,"asset"),...objects(s,"memory_item")])if(a.topic!==null&&!builtInTopics.has(a.topic))requireRef(r.knowledge_topic,a.topic,"custom topic",a.product_id);
 for(const m of objects(s,"memory_item"))for(const id of optionalArray(m.scope,"memory scope"))requireRef(r.format,id,"memory scope");
 for(const l of objects(s,"release_decision")){
  const a=requireRef(r.asset,l.asset_id,"release asset");
  optionalRef(r.memory_item,l.line_id,"release line",a.product_id);
 }
}
function validateContent(s,r){
 for(const d of objects(s,"draft")){
  const channels=array(d.channel_ids,"draft channels");
  for(const id of channels)requireChannel(r.channel,id,d.product_id,"draft channel");
  for(const id of array(d.joined,"draft joined"))if(!channels.includes(id))throw label("draft joined channel");
  optionalRef(r.remix_session,d.remix_id,"draft remix",d.product_id);
 }
 for(const p of objects(s,"post")){
  requireChannel(r.channel,p.channel_id,p.product_id,"post channel");
  // Source sync.ts adopts posts created in Buffer with groupId buffer-<bufferPostId>.
  if(!(typeof p.buffer_post_id==="string"&&p.buffer_post_id.length>0&&p.group_id==="buffer-"+p.buffer_post_id))requireRef(r.draft,p.group_id,"post draft group",p.product_id);
 }
 for(const m of objects(s,"metric_day"))requireRef(r.post,m.post_id,"metric post");
 for(const u of objects(s,"place_use"))requireRef(r.place,u.place_id,"place use");
 for(const x of objects(s,"remix_session")){
  requireRef(r.format,x.format_id,"remix format");
  optionalRef(r.asset,x.asset_id,"remix asset",x.product_id);
  optionalRef(r.draft,x.draft_id,"remix draft",x.product_id);
 }
}
function validateBatches(s,r){
 for(const b of objects(s,"batch")){
  optionalRef(r.batch,b.replaced_by,"batch replacement",b.product_id);
  for(const item of array(b.items,"batch items")){
   if(!object(item)||!Array.isArray(item.channels)||!Array.isArray(item.joined)||!Array.isArray(item.parts))throw label("batch item");
   requireRef(r.draft,item.draftId,"batch draft",b.product_id);
   for(const c of item.channels)requireChannel(r.channel,c?.id,b.product_id,"batch channel");
   for(const id of item.joined)if(!item.channels.some(c=>c.id===id))throw label("batch joined");
  }
  for(const item of optionalArray(b.outcome,"batch outcome")){
   if(!object(item)||!Array.isArray(item.postIds))throw label("batch outcome");
   requireRef(r.draft,item.draftId,"batch outcome draft",b.product_id);
   for(const id of item.postIds)requireRef(r.post,id,"batch outcome post",b.product_id);
  }
 }
}
function validateJobHistory(s,r){
 for(const run of objects(s,"autopilot_runs"))requireRef(r.autopilots,run.job,"job run");
 for(const a of objects(s,"approvals")){
  const artifact=requireRef(r.artifacts,a.run_id,"approval artifact");
  if(a.digest!==artifact.digest)throw label("approval digest");
 }
 for(const o of objects(s,"outward_actions")){
  const approval=requireRef(r.approvals,o.run_id,"outward approval");
  if(o.digest!==approval.digest)throw label("outward digest");
 }
}
const jsonFields={product:["areas","languages","fits"],channel:["schedule"],memory_item:["scope","languages","hours"],format:["parts","languages","examples"],remix_session:["rounds","learned","brief"],draft:["media","channel_ids","more","joined"],post:["media","metrics","more"],metric_day:["metrics"],place:["fits"],batch:["items","outcome"]};
const arrayFields=new Set(["areas","languages","fits","schedule","scope","parts","rounds","learned","media","channel_ids","more","joined","items","outcome"]);
function validateJson(s){
 for(const [name,fields] of Object.entries(jsonFields))for(const row of objects(s,name))for(const col of fields){
  if(row[col]===null)continue;
  const v=json(row[col],name+"."+col);
  if(arrayFields.has(col)?!Array.isArray(v):!object(v))throw label(name+"."+col+" shape");
 }
}
export function validateReferences(snapshot){
 validateJson(snapshot);
 const r=refsFor(snapshot);
 ownerRows(snapshot,r);validateAssets(snapshot,r);validateContent(snapshot,r);validateBatches(snapshot,r);validateJobHistory(snapshot,r);
}
