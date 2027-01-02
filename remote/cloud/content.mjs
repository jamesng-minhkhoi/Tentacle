import { digest,exact,fail,guard,idPattern,json,mutate,nonempty,page,parse,scoped,string,utf8 } from "./core.mjs";
const draftFields="id,title,caption,media,channel_ids,format_name,language,hook,source,more,joined,created_at,updated_at";
const knowledgeFields="id,part,text,evidence,channel,scope,topic,languages,hours,created_at";
const model={
 drafts:{table:"draft",columns:draftFields},
 knowledge:{table:"memory_item",columns:knowledgeFields}
};
const draftMetaFields=["formatName","language","hook"];
const sentGuard="NOT EXISTS(SELECT 1 FROM post WHERE post.group_id=draft.id AND post.product_id=draft.product_id AND post.state!='cancelled')";
const validLanguage=v=>{try{return typeof v==="string"&&/^[a-z]{2,3}(-[a-z0-9]{2,8}){0,2}$/i.test(v)&&Intl.getCanonicalLocales(v)[0]===v&&!!new Intl.DisplayNames("en",{type:"language",fallback:"none"}).of(v);}catch{return false;}};
const optional=(b,k,fn)=>!Object.hasOwn(b,k)||b[k]===null||fn(b[k]);
const validDraft=b=>nonempty(b.title,150)&&string(b.caption)&&optional(b,"formatName",v=>nonempty(v,80))&&optional(b,"language",validLanguage)&&optional(b,"hook",v=>nonempty(v,240));
const metadata=b=>draftMetaFields.map(k=>b[k]??null);
const metaFingerprint=b=>draftMetaFields.map(k=>[Object.hasOwn(b,k),b[k]??null]);
const validKnowledge=b=>nonempty(b.part,80)&&nonempty(b.text,10000)&&nonempty(b.evidence,1000);
async function read(req,env,ctx){
 const {resource,product,id}=ctx;
 const {table,columns}=model[resource];
 const sql="SELECT "+columns+" FROM "+table+" WHERE product_id=? AND removed_at IS NULL"+(resource==="knowledge"?" AND part!='pass'":" AND "+sentGuard);
 if(id){
  const row=await scoped(sql+" AND id=?",env,product,id).first();
  return row?json(row):fail("not found",404);
 }
 return page(req,env,sql,[product]);
}
const validAssetRef=a=>exact(a,["id","alt"])&&typeof a.id==="string"&&idPattern.test(a.id)&&optional(a,"alt",v=>nonempty(v,1000));
function validParts(parts,caption){
 return Array.isArray(parts)&&parts.length>=1&&parts.length<=20&&parts[0]?.text===caption&&parts.every(p=>exact(p,["text","assets"])&&string(p.text)&&Array.isArray(p.assets)&&p.assets.length<=20&&(p.text.trim()||p.assets.length)&&p.assets.every(validAssetRef));
}
const assetSql="SELECT a.id,a.file,a.mime,a.width,a.height,a.name,m.object_key,m.sha256,m.byte_size FROM asset a JOIN cloud_media m ON m.asset_id=a.id AND m.product_id=a.product_id WHERE a.product_id=? AND a.id=? AND a.removed_at IS NULL";
const extTypes={png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",mp4:"video/mp4",mov:"video/quicktime"};
function validAttachment(row,product){
 if(!row||typeof row.file!=="string"||!/^[a-zA-Z0-9_-]{1,120}\.(png|jpg|jpeg|webp|mp4|mov)$/.test(row.file))return false;
 const ext=row.file.split(".").at(-1);
 return extTypes[ext]===row.mime&&typeof row.sha256==="string"&&/^[a-f0-9]{64}$/.test(row.sha256)&&row.object_key===product+"/"+row.sha256+"."+ext&&Number.isSafeInteger(row.byte_size)&&row.byte_size>0&&row.byte_size<=32*1024*1024;
}
async function resolveAttachment(env,product,id){
 const row=await env.DB.prepare(assetSql).bind(product,id).first();
 if(!validAttachment(row,product))return null;
 const head=await env.MEDIA.head(row.object_key);
 if(!head||head.size!==row.byte_size||head.customMetadata?.sha256!==row.sha256||head.customMetadata?.product!==product||head.httpMetadata?.contentType!==row.mime)return null;
 return row;
}
const attachmentFence="EXISTS(SELECT 1 FROM asset a JOIN cloud_media m ON m.asset_id=a.id AND m.product_id=a.product_id WHERE a.product_id=? AND a.id=? AND a.removed_at IS NULL AND a.file=? AND a.mime=? AND m.sha256=? AND m.object_key=? AND m.byte_size=?)";
async function replayAttachment(req,env,ctx,payload){
 const key=req.headers.get("idempotency-key");
 if(!key||!idPattern.test(key))return fail("idempotency key required");
 const previous=await env.DB.prepare("SELECT fingerprint,status,response FROM cloud_request_log WHERE product_id=? AND actor_id=? AND request_key=?").bind(ctx.product,ctx.actor,key).first();
 if(!previous)return null;
 const fingerprint=await digest(utf8.encode(JSON.stringify([req.method,new URL(req.url).pathname,payload])));
 if(previous.fingerprint!==fingerprint)return fail("idempotency key conflict",409);
 return previous.status===0?fail("incomplete request",503):json(JSON.parse(previous.response),previous.status);
}
async function attachCreate(req,env,ctx,b){
 if(!validParts(b.parts,b.caption))return fail("invalid draft parts");
 const refs=b.parts.flatMap(p=>p.assets),ids=[...new Set(refs.map(a=>a.id))];
 if(refs.length>20||ids.length>12)return fail("attachment limit exceeded");
 const fingerprint=[b.id,b.title,b.caption,...metaFingerprint(b),b.parts];
 const replay=await replayAttachment(req,env,ctx,fingerprint);
 if(replay)return replay;
 const rows=[];
 for(const id of ids){
  const row=await resolveAttachment(env,ctx.product,id);
  if(!row)return fail("attachment unavailable",404);
  rows.push(row);
 }
 const map=new Map(rows.map(r=>[r.id,r]));
 const parts=b.parts.map(p=>({text:p.text,media:p.assets.map(a=>{const row=map.get(a.id);return {file:row.file,mime:row.mime,width:row.width??0,height:row.height??0,alt:a.alt??row.name};})}));
 const fences=rows.map(()=>attachmentFence);
 const params=rows.flatMap(r=>[ctx.product,r.id,r.file,r.mime,r.sha256,r.object_key,r.byte_size]);
 // The schema already stores an asset basename and metadata in each part. No paths
 // are accepted from callers; all asset pointers are checked in the mutation transaction.
 return mutate(req,env,ctx,fingerprint,
  "INSERT INTO draft(id,product_id,title,caption,media,more,channel_ids,created_at,updated_at,source,format_name,language,hook) SELECT ?,?,?,?,?,?,'[]',?,?,NULL,?,?,? WHERE "+(fences.length?fences.join(" AND ")+" AND ":"")+guard+" ON CONFLICT DO NOTHING",
  [b.id,ctx.product,b.title,b.caption,JSON.stringify(parts[0].media),JSON.stringify(parts.slice(1)),Date.now(),Date.now(),...metadata(b),...params],{id:b.id,title:b.title,caption:b.caption},201);
}
async function draftCreate(req,env,ctx,b){
 if(!exact(b,["id","title","caption","parts",...draftMetaFields])||!validDraft(b))return fail("invalid draft");
 if(Object.hasOwn(b,"parts"))return attachCreate(req,env,ctx,b);
 return mutate(req,env,ctx,[b.id,b.title,b.caption,...metaFingerprint(b)],
  "INSERT INTO draft(id,product_id,title,caption,media,channel_ids,created_at,updated_at,source,format_name,language,hook) SELECT ?,?,?,?,'[]','[]',?,?,NULL,?,?,? WHERE "+guard+" ON CONFLICT DO NOTHING",
  [b.id,ctx.product,b.title,b.caption,Date.now(),Date.now(),...metadata(b)],{id:b.id,title:b.title,caption:b.caption},201);
}
async function knowledgeCreate(req,env,ctx,b){
 if(!exact(b,["id","part","text","evidence"])||!validKnowledge(b))return fail("invalid knowledge");
 return mutate(req,env,ctx,[b.id,b.part,b.text,b.evidence],
  "INSERT INTO memory_item(id,product_id,part,text,evidence,created_at) SELECT ?,?,?,?,?,? WHERE "+guard+" ON CONFLICT DO NOTHING",
  [b.id,ctx.product,b.part,b.text,b.evidence,Date.now()],{id:b.id,part:b.part,text:b.text,evidence:b.evidence},201);
}
async function create(req,env,ctx){
 const b=await parse(req);
 if(!idPattern.test(b?.id??""))return fail("invalid id");
 return ctx.resource==="drafts"?draftCreate(req,env,ctx,b):knowledgeCreate(req,env,ctx,b);
}
async function patch(req,env,ctx){
 const b=await parse(req),{id,product}=ctx;
 if(ctx.resource==="drafts"){
  if(!exact(b,["title","caption",...draftMetaFields])||!validDraft(b))return fail("invalid draft");
  return mutate(req,env,ctx,[b.title,b.caption,...metaFingerprint(b)],"UPDATE draft SET title=?,caption=?,updated_at=?,format_name=CASE WHEN ? THEN ? ELSE format_name END,language=CASE WHEN ? THEN ? ELSE language END,hook=CASE WHEN ? THEN ? ELSE hook END WHERE product_id=? AND id=? AND removed_at IS NULL AND "+sentGuard+" AND "+guard,[b.title,b.caption,Date.now(),...draftMetaFields.flatMap(k=>[Number(Object.hasOwn(b,k)),b[k]??null]),product,id],{id,title:b.title,caption:b.caption});
 }
 if(!exact(b,["part","text","evidence"])||!validKnowledge(b))return fail("invalid knowledge");
 return mutate(req,env,ctx,[b.part,b.text,b.evidence],"UPDATE memory_item SET part=?,text=?,evidence=? WHERE product_id=? AND id=? AND removed_at IS NULL AND "+guard,[b.part,b.text,b.evidence,product,id],{id,part:b.part,text:b.text,evidence:b.evidence});
}
export async function content(req,env,ctx){
 if(ctx.action)return fail("not found",404);
 if(req.method==="GET")return read(req,env,ctx);
 if(req.method==="POST"&&!ctx.id)return create(req,env,ctx);
 if(req.method==="PATCH"&&ctx.id)return patch(req,env,ctx);
 if(req.method==="DELETE"&&ctx.id)return mutate(req,env,ctx,null,"UPDATE "+model[ctx.resource].table+" SET removed_at=? WHERE product_id=? AND id=? AND removed_at IS NULL AND "+(ctx.resource==="drafts"?sentGuard+" AND ":"")+guard,[Date.now(),ctx.product,ctx.id],{id:ctx.id,removed:true});
 return fail("not found",404);
}
const formatSql="SELECT id,name,type,example,why,channel,parts,edited,languages,examples,has_image,source,created_at FROM format WHERE removed_at IS NULL";
const placeSql="SELECT p.id,p.name,p.url,p.submit_url,p.region,p.kind,p.cost,p.barrier,p.fits,p.audience,p.requirements,p.rules,p.best_format,p.priority,p.verified,p.checked,p.added,u.state,u.link,u.posted_at,u.result,u.text AS use_text FROM place p LEFT JOIN place_use u ON u.product_id=? AND u.place_id=p.id WHERE p.removed_at IS NULL";
export async function catalogs(req,env,ctx){
 if(req.method!=="GET"||ctx.id||ctx.action)return fail("not found",404);
 if(ctx.resource==="formats")return page(req,env,formatSql,[]);
 if(ctx.resource==="topics")return page(req,env,"SELECT id,name FROM knowledge_topic WHERE product_id=? AND removed_at IS NULL",[ctx.product]);
 return page(req,env,placeSql,[ctx.product],"p.id");
}
export async function products(req,env,ctx){
 if(req.method!=="GET"||!Array.isArray(ctx.grants))return fail("not found",404);
 if(!ctx.grants.length)return json([]);
 const ids=ctx.grants.map(g=>g.id);
 const sql="SELECT id,slug,name,site_url,areas,languages,language,knowledge_kind,fits,created_at FROM product WHERE removed_at IS NULL AND id IN ("+ids.map(()=>"?").join(",")+") ORDER BY id";
 const rows=(await env.DB.prepare(sql).bind(...ids).all()).results;
 return json(rows);
}
