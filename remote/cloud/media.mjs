import { exact,fail,guard,json,mutate,nonempty,page,parse,scoped,string } from "./core.mjs";
const meta="SELECT a.id,a.kind,a.name,a.mime,a.width,a.height,a.text,a.topic,a.language,a.version_of,a.source,a.used_count,a.created_at,CASE WHEN m.asset_id IS NULL THEN 0 ELSE 1 END AS media_available,m.sha256 AS media_sha256,m.byte_size AS media_size FROM asset a LEFT JOIN cloud_media m ON m.asset_id=a.id AND m.product_id=a.product_id WHERE a.product_id=? AND a.removed_at IS NULL";
async function metadata(req,env,ctx){
 if(ctx.id){
  const row=await scoped(meta+" AND a.id=?",env,ctx.product,ctx.id).first();
  return row?json(row):fail("not found",404);
 }
 return page(req,env,meta,[ctx.product],"a.id");
}
async function patchMetadata(req,env,ctx){
 const b=await parse(req),{id,product}=ctx;
 if(!exact(b,["name","text"])||!nonempty(b.name,150)||!(b.text===null||string(b.text,10000)))return fail("invalid asset metadata");
 return mutate(req,env,ctx,[b.name,b.text],"UPDATE asset SET name=?,text=? WHERE product_id=? AND id=? AND removed_at IS NULL AND "+guard,[b.name,b.text,product,id],{id,name:b.name,text:b.text});
}
function parseRange(value,size){
 const match=value.match(/^bytes=(\d*)-(\d*)$/);
 if(!match||(!match[1]&&!match[2]))return null;
 const first=match[1]?Number(match[1]):null,last=match[2]?Number(match[2]):null;
 if((first!==null&&!Number.isSafeInteger(first))||(last!==null&&!Number.isSafeInteger(last)))return null;
 const start=first??Math.max(0,size-last),end=first===null?size-1:Math.min(last??size-1,size-1);
 if(start>end||start>=size)return null;
 return {offset:start,length:end-start+1,end};
}
const mediaTypes=["image/png","image/jpeg","image/webp","video/mp4","video/quicktime"];
async function mappedObject(env,ctx){
 const row=await scoped("SELECT a.mime,m.object_key,m.sha256,m.byte_size FROM asset a JOIN cloud_media m ON m.asset_id=a.id AND m.product_id=a.product_id WHERE a.product_id=? AND a.id=? AND a.removed_at IS NULL",env,ctx.product,ctx.id).first();
 // No arbitrary old path reads: only verified keyed R2 objects from a separately validated manifest.
 if(!row||!row.object_key.startsWith(ctx.product+"/")||!mediaTypes.includes(row.mime))return null;
 return row;
}
const headMatches=(head,row)=>head&&head.size===row.byte_size&&head.customMetadata?.sha256===row.sha256;
const objectMatches=(object,head,row)=>object&&object.etag===head.etag&&object.customMetadata?.sha256===row.sha256&&object.body;
function streamHeaders(row,head,range){
 const headers={"content-type":row.mime,"content-length":String(range?range.length:head.size),"accept-ranges":"bytes","cache-control":"private, no-store","x-content-type-options":"nosniff","etag":head.httpEtag};
 if(range)headers["content-range"]="bytes "+range.offset+"-"+range.end+"/"+head.size;
 return headers;
}
function invalidRange(size){
 return new Response(null,{status:416,headers:{"content-range":"bytes */"+size,"cache-control":"private, no-store"}});
}
async function stream(req,env,ctx){
 const row=await mappedObject(env,ctx);
 if(!row)return fail("not found",404);
 const head=await env.MEDIA.head(row.object_key);
 if(!headMatches(head,row))return fail("media unavailable",503);
 let range;
 if(req.method==="GET"&&req.headers.has("range")){
  range=parseRange(req.headers.get("range"),head.size);
  if(!range)return invalidRange(head.size);
 }
 const headers=streamHeaders(row,head,range);
 if(req.method==="HEAD")return new Response(null,{status:200,headers});
 const object=await env.MEDIA.get(row.object_key,range?{range:{offset:range.offset,length:range.length}}:undefined);
 if(!objectMatches(object,head,row))return fail("media unavailable",503);
 return new Response(object.body,{status:range?206:200,headers});
}
export async function assets(req,env,ctx){
 const {id,action,product}=ctx;
 if(req.method==="GET"&&(!id||action==="meta"))return metadata(req,env,ctx);
 if((req.method==="GET"||req.method==="HEAD")&&id&&!action)return stream(req,env,ctx);
 if(req.method==="PATCH"&&id&&action==="meta")return patchMetadata(req,env,ctx);
 if(req.method==="DELETE"&&id&&!action)return mutate(req,env,ctx,null,"UPDATE asset SET removed_at=? WHERE product_id=? AND id=? AND removed_at IS NULL AND "+guard,[Date.now(),product,id],{id,removed:true});
 // Upload is intentionally not active before codec validation and D1/R2 reservation/reconciliation.
 return fail("not found",404);
}
