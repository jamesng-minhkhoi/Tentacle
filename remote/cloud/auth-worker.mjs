// Internal-only service binding entrypoint. No login, issuing/enrollment, cookie or credential routes.
import { authConfig,verifyAccessToken } from "./auth-token.mjs";
import { exact,fail,idPattern,json,parse } from "./core.mjs";

function allowedRequest(req){
 const url=new URL(req.url);
 return url.origin==="https://tentacle-auth.internal"&&url.pathname==="/v1/authorize"&&!url.search&&req.method==="POST";
}
function requestedProduct(body){
 if(!exact(body,["product"])||!Object.hasOwn(body,"product"))return false;
 return body.product===null||typeof body.product==="string"&&idPattern.test(body.product);
}
const validGrant=r=>typeof r.product_id==="string"&&idPattern.test(r.product_id)&&["reader","editor"].includes(r.role);
const tokenSQL="SELECT d.device_id,t.expires_at,g.product_id,g.role FROM auth_token t JOIN auth_device d ON d.device_id=t.device_id AND d.revoked_at IS NULL LEFT JOIN auth_product_grant g ON g.device_id=d.device_id AND g.revoked_at IS NULL";
async function lookup(env,token,product){
 // One fresh D1 query, never cache grants or token revocation. Primary session avoids stale read replicas.
 const db=env.AUTH_DB.withSession("first-primary");
 const condition=product===null?"":" AND g.product_id=?";
 const sql=tokenSQL+condition+" WHERE t.jti=? AND t.issuer=? AND t.audience=? AND t.kid=? AND t.issued_at=? AND t.expires_at=? AND t.revoked_at IS NULL AND d.owner_sub=? AND t.expires_at>? ORDER BY g.product_id LIMIT 101";
 return (await db.prepare(sql).bind(...(product===null?[]:[product]),token.jti,token.issuer,token.audience,token.kid,token.issuedAt,token.expiresAt,token.owner,Math.floor(Date.now()/1000)).all()).results;
}
function grantResponse(rows,product){
 const first=rows[0];
 if(!first||typeof first.device_id!=="string"||!idPattern.test(first.device_id))return fail("unauthenticated",401);
 const expiresAt=Math.min(first.expires_at*1000,Date.now()+45000);
 if(!Number.isSafeInteger(expiresAt)||expiresAt<=Date.now())return fail("unauthenticated",401);
 const subject=first.device_id;
 if(product!==null)return validGrant(first)&&first.product_id===product?json({subject,product,role:first.role,expiresAt}):fail("not found",403);
 const granted=rows.filter(r=>r.product_id!==null);
 if(granted.length>100||!granted.every(validGrant))return fail("authorization unavailable",503);
 return json({subject,products:granted.map(r=>({id:r.product_id,role:r.role})),expiresAt});
}
const worker={
 async fetch(req,env){
  try{
   const config=authConfig(env);
   if(!config)return fail("authorization unavailable",503);
   if(!allowedRequest(req))return fail("not found",404);
   const body=await parse(req);
   if(!requestedProduct(body))return fail("invalid request",400);
   const token=await verifyAccessToken(req.headers.get("authorization"),config);
   if(!token)return fail("unauthenticated",401);
   return grantResponse(await lookup(env,token,body.product),body.product);
  }catch{return fail("authorization unavailable",503);}
 },
};
export default worker;
