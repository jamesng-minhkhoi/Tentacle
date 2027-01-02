// Deliberately separate from the Mac Worker; no platform/provider or local DB access.
export const json=(data,status=200)=>Response.json(data,{status,headers:{"cache-control":"private, no-store","x-content-type-options":"nosniff"}});
export const fail=(error,status=400)=>json({error},status);
export const idPattern=/^[a-zA-Z0-9_:-]{1,100}$/;
export const utf8=new TextEncoder();
export const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
export const scoped=(sql,env,product,...params)=>env.DB.prepare(sql).bind(product,...params);
export const exact=(b,fields)=>b&&Object.keys(b).every(k=>fields.includes(k));
export const string=(v,max=10000)=>typeof v==="string"&&v.length<=max;
export const nonempty=(v,max)=>string(v,max)&&v.trim().length>0;
export async function boundedBody(req,max){
 const reader=req.body?.getReader();
 if(!reader)return null;
 let size=0;const chunks=[];
 try{
  while(true){
   const {value,done}=await reader.read();
   if(done)break;
   size+=value.length;
   if(size>max){await reader.cancel();return null;}
   chunks.push(value);
  }
 }finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;
 for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
 return bytes;
}
export async function parse(req){
 if(req.headers.get("content-type")?.split(";")[0]!=="application/json")return null;
 try{
  const bytes=await boundedBody(req,65536);
  const b=bytes&&JSON.parse(new TextDecoder().decode(bytes));
  return b&&typeof b==="object"&&!Array.isArray(b)?b:null;
 }catch{return null;}
}
export const guard="EXISTS(SELECT 1 FROM cloud_request_log l JOIN product p ON p.id=l.product_id AND p.removed_at IS NULL WHERE l.product_id=? AND l.actor_id=? AND l.request_key=? AND l.nonce=?)";
// Ledger+mutation one D1 batch, nonce ensures only winning invocation mutates.
export async function mutate(req,env,ctx,payload,sql,params,response,success=200){
 const key=req.headers.get("idempotency-key");
 if(!key||!idPattern.test(key))return fail("idempotency key required");
 const fingerprint=await digest(utf8.encode(JSON.stringify([req.method,new URL(req.url).pathname,payload])));
 const nonce=crypto.randomUUID(),scope=[ctx.product,ctx.actor,key],fence=[...scope,nonce];
 await env.DB.batch([
  env.DB.prepare("INSERT INTO cloud_request_log(product_id,actor_id,request_key,fingerprint,nonce,status,response,created_at) VALUES(?,?,?,?,?,0,?,?) ON CONFLICT DO NOTHING").bind(...scope,fingerprint,nonce,"{}",Date.now()),
  env.DB.prepare(sql).bind(...params,...fence),
  env.DB.prepare("UPDATE cloud_request_log SET status=CASE WHEN changes()>0 THEN ? ELSE 409 END,response=CASE WHEN changes()>0 THEN ? ELSE ? END WHERE product_id=? AND actor_id=? AND request_key=? AND nonce=?").bind(success,JSON.stringify(response),JSON.stringify({error:"mutation conflict"}),...fence)
 ]);
 const row=await env.DB.prepare("SELECT fingerprint,status,response FROM cloud_request_log WHERE product_id=? AND actor_id=? AND request_key=?").bind(...scope).first();
 if(!row||row.fingerprint!==fingerprint)return fail("idempotency key conflict",409);
 if(row.status===0)return fail("incomplete request",503);
 return json(JSON.parse(row.response),row.status);
}

// Legacy candidate list without query remains an array; explicit cursor mode is bounded and lossless.
function pageOptions(req){
 const q=new URL(req.url).searchParams;
 const cursor=q.get("cursor"),raw=q.get("limit");
 const explicit=q.has("cursor")||q.has("limit");
 const limit=raw===null?100:Number(raw);
 if(!Number.isInteger(limit)||limit<1||limit>100||cursor!==null&&!idPattern.test(cursor))return null;
 if(q.getAll("cursor").length>1||q.getAll("limit").length>1||[...q.keys()].some(k=>!["cursor","limit"].includes(k)))return null;
 return {cursor,limit,explicit};
}
export async function page(req,env,sql,params,idColumn="id"){
 const options=pageOptions(req);
 if(!options)return fail("invalid list query");
 const {cursor,limit,explicit}=options;
 const after=cursor===null?"":" AND "+idColumn+">?";
 const rows=(await env.DB.prepare(sql+after+" ORDER BY "+idColumn+" LIMIT ?").bind(...params,...(cursor===null?[]:[cursor]),limit+(explicit?1:0)).all()).results;
 if(!explicit)return json(rows);
 const items=rows.slice(0,limit);
 return json({items,nextCursor:rows.length>limit?items.at(-1).id:null});
}
