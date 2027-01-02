// Standard JWT access-token verifier. Only preconfigured public RSA keys, no signing or remote key fetch.
import { idPattern } from "./core.mjs";
const headerFields=["alg","typ","kid"];
const keyFields=["kty","kid","alg","use","key_ops","n","e"];
const maxToken=8192,maxLifetime=900;
const everyKey=(value,allowed)=>value&&typeof value==="object"&&!Array.isArray(value)&&Object.keys(value).every(k=>allowed.includes(k));
const boundedText=(value,max)=>typeof value==="string"&&value.length>0&&value.length<=max;
function decode(segment,max){
 if(!boundedText(segment,max)||!/^[A-Za-z0-9_-]+$/.test(segment)||segment.length%4===1)throw Error("malformed token");
 const raw=atob(segment.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-segment.length%4)%4));
 const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
 const canonical=btoa(raw).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
 if(canonical!==segment)throw Error("noncanonical token");
 return bytes;
}
function object(segment,max){
 const parsed=JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(decode(segment,max)));
 if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw Error("invalid JSON object");
 return parsed;
}
function issuerValid(value){
 if(!boundedText(value,512))return false;
 try{const url=new URL(value);return url.protocol==="https:"&&!url.username&&!url.password&&!url.search&&!url.hash;}catch{return false;}
}
function publicKeyValid(jwk){
 if(!everyKey(jwk,keyFields)||jwk.kty!=="RSA"||jwk.alg!=="RS256"||jwk.use!=="sig"||typeof jwk.kid!=="string"||!idPattern.test(jwk.kid)||jwk.e!=="AQAB")return false;
 if(jwk.key_ops!==undefined&&(!Array.isArray(jwk.key_ops)||jwk.key_ops.length!==1||jwk.key_ops[0]!=="verify"))return false;
 const modulus=decode(jwk.n,700);
 return modulus.length>=256&&modulus.length<=512&&(modulus[0]&128)!==0;
}
export function authConfig(env){
 if(env.CLOUD_AUTH_ENABLED!=="1"||typeof env.AUTH_DB?.withSession!=="function"||!issuerValid(env.AUTH_ISSUER)||!boundedText(env.AUTH_AUDIENCE,200)||!boundedText(env.AUTH_OWNER_SUB,200)||!boundedText(env.AUTH_JWKS_JSON,16384))return null;
 try{
  const parsed=JSON.parse(env.AUTH_JWKS_JSON);
  if(!everyKey(parsed,["keys"])||!Array.isArray(parsed.keys)||parsed.keys.length<1||parsed.keys.length>4)return null;
  if(!parsed.keys.every(publicKeyValid))return null;
  const keys=new Map(parsed.keys.map(k=>[k.kid,k]));
  if(keys.size!==parsed.keys.length)return null;
  return {issuer:env.AUTH_ISSUER,audience:env.AUTH_AUDIENCE,owner:env.AUTH_OWNER_SUB,keys};
 }catch{return null;}
}
function claimsValid(claims,config,now){
 if(claims.iss!==config.issuer||claims.aud!==config.audience||claims.sub!==config.owner||typeof claims.jti!=="string"||!idPattern.test(claims.jti))return false;
 const {iat,nbf,exp}=claims;
 return [iat,nbf,exp].every(Number.isSafeInteger)&&iat>0&&iat<=nbf&&nbf<=now&&now<exp&&exp-iat<=maxLifetime;
}
async function signatureMatches(jwk,signature,signed){
 const key=await crypto.subtle.importKey("jwk",jwk,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["verify"]);
 const length=decode(jwk.n,700).length;
 if(signature.length!==length)return false;
 return crypto.subtle.verify("RSASSA-PKCS1-v1_5",key,signature,new TextEncoder().encode(signed));
}
export async function verifyAccessToken(authorization,config,now=Math.floor(Date.now()/1000)){
 try{
  if(!boundedText(authorization,maxToken)||!authorization.startsWith("Bearer "))return null;
  const pieces=authorization.slice(7).split(".");
  if(pieces.length!==3)return null;
  const [head,body,sig]=pieces;
  const header=object(head,1024),claims=object(body,4096);
  if(!everyKey(header,headerFields)||header.alg!=="RS256"||header.typ!=="at+jwt"||typeof header.kid!=="string")return null;
  const jwk=config.keys.get(header.kid);
  if(!jwk||!claimsValid(claims,config,now))return null;
  const signature=decode(sig,700);
  if(!await signatureMatches(jwk,signature,head+"."+body))return null;
  return {owner:claims.sub,jti:claims.jti,issuer:claims.iss,audience:claims.aud,issuedAt:claims.iat,expiresAt:claims.exp,kid:header.kid};
 }catch{return null;}
}
