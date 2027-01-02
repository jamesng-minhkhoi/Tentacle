import { fail,idPattern,parse } from "./core.mjs";
const routePattern=/^\/v1\/products\/([^/]+)\/(knowledge|formats|places|drafts|assets|topics)(?:\/([^/]+))?(?:\/([^/]+))?$/;
export const ready=env=>env.CLOUD_API_ENABLED==="1"&&env.DB&&env.MEDIA&&env.AUTH&&typeof env.AUTH.fetch==="function";
function routeOf(req){
 const path=new URL(req.url).pathname;
 if(path==="/v1/products"&&req.method==="GET")return {product:null,resource:"products"};
 const m=path.match(routePattern);
 if(!m)return null;
 const [,product,resource,id,action]=m;
 if(!idPattern.test(product)||(id&&!idPattern.test(id)))return null;
 return {product,resource,id,action};
}
const roleValid=role=>["reader","editor"].includes(role);
const validIdentity=grant=>grant&&typeof grant.subject==="string"&&idPattern.test(grant.subject)&&Number.isSafeInteger(grant.expiresAt)&&grant.expiresAt>Date.now()&&grant.expiresAt<=Date.now()+60000;
function validGrant(grant,product){
 return validIdentity(grant)&&grant.product===product&&roleValid(grant.role);
}
function validListGrant(grant){
 if(!validIdentity(grant)||!Array.isArray(grant.products)||grant.products.length>100)return false;
 const keys=grant.products.map(p=>p?.id);
 return new Set(keys).size===keys.length&&grant.products.every(p=>typeof p?.id==="string"&&idPattern.test(p.id)&&roleValid(p.role));
}
// AUTH is an internal service binding, not a public URL or a client-provided identity.
// It must validate the real bearer, revocation, audience, expiry and product grants.
// This worker never accepts cookies, forwarded identity headers or local bypasses.
async function authorize(req,env,product){
 const authorization=req.headers.get("authorization");
 if(!authorization?.startsWith("Bearer ")||authorization.length>8192||authorization.length<8)return {error:fail("unauthenticated",401)};
 const authReq=new Request("https://tentacle-auth.internal/v1/authorize",{method:"POST",headers:{authorization,"content-type":"application/json"},body:JSON.stringify({product})});
 const response=await env.AUTH.fetch(authReq);
 if(response.status===401)return {error:fail("unauthenticated",401)};
 if(response.status===403||response.status===404)return {error:fail("not found",404)};
 if(response.status!==200)return {error:fail("authorization unavailable",503)};
 const grant=await parse(response);
 if(product===null)return validListGrant(grant)?{actor:grant.subject,grants:grant.products}:{error:fail("not found",404)};
 return validGrant(grant,product)?{actor:grant.subject,role:grant.role}:{error:fail("not found",404)};
}
export async function context(req,env){
 if(!ready(env))return {error:fail("cloud unavailable",503)};
 const route=routeOf(req);
 if(!route)return {error:fail("not found",404)};
 const identity=await authorize(req,env,route.product);
 if(identity.error)return identity;
 if(route.resource==="products")return {...route,...identity};
 const active=await env.DB.prepare("SELECT id FROM product WHERE id=? AND removed_at IS NULL").bind(route.product).first();
 if(!active)return {error:fail("not found",404)};
 const read=req.method==="GET"||req.method==="HEAD";
 if(!read&&(identity.role!=="editor"||env.CLOUD_WRITE_ENABLED!=="1"))return {error:fail("forbidden",403)};
 return {...route,...identity};
}
