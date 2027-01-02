// Syntax-only refs. Never resolve or open a path; fixture runner injects synthetic bytes.
import { createHash } from "node:crypto";
import { objects } from "./schema.mjs";
const types={png:"image/png",jpg:"image/jpeg",webp:"image/webp",mp4:"video/mp4",mov:"video/quicktime"};
const filePattern=/^[a-zA-Z0-9_-]{1,120}\.(png|jpg|webp|mp4|mov)$/;
const productPattern=/^[a-zA-Z0-9_:-]{1,100}$/;
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const maxFixtureBytes=2*1024*1024;
function reference(map,product,file,mime){
 if(typeof product!=="string"||!productPattern.test(product)||typeof file!=="string"||!filePattern.test(file))throw Error("invalid local media reference");
 const ext=file.split(".").at(-1),expected=types[ext];
 if(mime!==expected)throw Error("media MIME/extension mismatch");
 const key=product+"/"+file;
 if(map.has(key)&&map.get(key).mime!==mime)throw Error("conflicting media reference");
 if(!map.has(key)&&map.size>=250)throw Error("fixture media reference ceiling exceeded");
 map.set(key,{ref:key,product,file,mime,ext});
}
function mediaList(map,product,media){
 if(!Array.isArray(media))throw Error("invalid media list");
 for(const m of media){
  if(!m||typeof m!=="object"||!Number.isFinite(m.width)||!Number.isFinite(m.height)||m.width<0||m.height<0)throw Error("invalid media object");
  reference(map,product,m.file,m.mime);
 }
}
function partsMedia(map,product,parts){
 if(!Array.isArray(parts))throw Error("invalid parts media");
 for(const part of parts){
  if(!part||typeof part!=="object"||typeof part.text!=="string")throw Error("invalid post part");
  mediaList(map,product,part.media);
 }
}
function nestedLegacyMedia(map,product,root,depth=0){
 if(depth>32)throw Error("legacy media nesting ceiling exceeded");
 // Legacy Remix fields are structured JSON; any object with a file property is
 // required to have a recognized MIME and safe basename. Reject unknown shapes.
 if(Array.isArray(root)){for(const v of root)nestedLegacyMedia(map,product,v,depth+1);return;}
 if(!root||typeof root!=="object")return;
 if(Object.hasOwn(root,"file")&&root.file!==null)reference(map,product,root.file,root.mime);
 for(const value of Object.values(root))nestedLegacyMedia(map,product,value,depth+1);
}
const icons=new Set(["paw","game","briefcase","document","globe","snowflake","rocket","shop","camera","music","book","house","leaf","lightning","chat"]);
function productIcons(map,snapshot){
 for(const p of objects(snapshot,"product")){
  if(p.icon===null||p.icon==="letter")continue;
  if(typeof p.icon!=="string")throw Error("invalid product icon");
  if(p.icon.startsWith("symbol:")&&icons.has(p.icon.slice(7)))continue;
  const match=/^file:(icon-[0-9a-f]{32}\.png)$/.exec(p.icon);
  if(!match)throw Error("invalid product icon");
  reference(map,p.id,match[1],"image/png");
 }
}
export function localMediaRefs(snapshot){
 const refs=new Map();
 productIcons(refs,snapshot);
 for(const a of objects(snapshot,"asset"))if(a.file!==null)reference(refs,a.product_id,a.file,a.mime);
 for(const name of ["draft","post"])for(const r of objects(snapshot,name)){
  mediaList(refs,r.product_id,JSON.parse(r.media));
  partsMedia(refs,r.product_id,JSON.parse(r.more));
 }
 for(const b of objects(snapshot,"batch"))for(const item of JSON.parse(b.items))partsMedia(refs,b.product_id,item.parts);
 for(const r of objects(snapshot,"remix_session"))for(const field of ["rounds","learned","brief"])nestedLegacyMedia(refs,r.product_id,JSON.parse(r[field]));
 return [...refs.values()].sort((a,b)=>a.ref.localeCompare(b.ref));
}
export function sniff(bytes,ext){
 const b=Buffer.from(bytes);
 if(ext==="png")return b.length>=33&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 if(ext==="jpg")return b.length>=4&&b[0]===255&&b[1]===216;
 if(ext==="webp")return b.length>=16&&b.toString("ascii",0,4)==="RIFF"&&b.toString("ascii",8,12)==="WEBP";
 if(ext==="mp4"||ext==="mov")return b.length>=16&&b.toString("ascii",4,8)==="ftyp"&&(ext==="mov"?b.toString("ascii",8,12)==="qt  ":b.toString("ascii",8,12)!=="qt  ");
 return false;
}
export async function inventory(snapshot,readSyntheticBytes){
 const items=[],blobs=new Map();let totalBytes=0;
 for(const ref of localMediaRefs(snapshot)){
  // A capability supplied by fixture only; the runner has no filesystem loader.
  const bytes=await readSyntheticBytes(ref);
  if(!(bytes instanceof Uint8Array)||bytes.length<1||bytes.length>maxFixtureBytes||!sniff(bytes,ref.ext))throw Error("missing, invalid or oversized fixture media");
  totalBytes+=bytes.length;
  if(totalBytes>32*1024*1024)throw Error("fixture media inventory byte ceiling exceeded");
  const digest=sha(bytes),objectKey=ref.product+"/"+digest+"."+ref.ext;
  const item={...ref,sha256:digest,size:bytes.length,objectKey};
  items.push(item);blobs.set(objectKey,Buffer.from(bytes));
 }
 return {items,blobs};
}
export async function verifyObject(bucket,item){
 const object=await bucket.get(item.objectKey);
 if(!object||object.size!==item.size||object.customMetadata?.sha256!==item.sha256||object.customMetadata?.product!==item.product||object.httpMetadata?.contentType!==item.mime)throw Error("R2 object metadata mismatch");
 if(sha(Buffer.from(await object.arrayBuffer()))!==item.sha256)throw Error("R2 object checksum mismatch");
}
export async function assertFixtureBucket(bucket,nonce){
 let marker;
 try{marker=await bucket.head("__fixture_only__/"+nonce);}catch{throw Error("fixture-only media guard missing");}
 if(!marker||marker.size!==0||marker.customMetadata?.nonce!==nonce||marker.customMetadata?.mode!=="synthetic-only")throw Error("fixture-only media guard mismatch");
}
export async function stageObjects(bucket,media,nonce){
 await assertFixtureBucket(bucket,nonce);
 const written=[],seen=new Set();
 for(const item of media.items){
  if(seen.has(item.objectKey))continue;
  seen.add(item.objectKey);
  const existing=await bucket.head(item.objectKey);
  if(!existing){
   const bytes=media.blobs.get(item.objectKey);
   if(!bytes||sha(bytes)!==item.sha256||bytes.length!==item.size)throw Error("fixture media bytes changed");
   const stored=await bucket.put(item.objectKey,bytes,{onlyIf:{etagDoesNotMatch:"*"},httpMetadata:{contentType:item.mime},customMetadata:{sha256:item.sha256,product:item.product}});
   if(stored)written.push(item.objectKey);
  }
  await verifyObject(bucket,item);
 }
 return {written,verified:seen.size};
}
