import { context } from "./access.mjs";
import { catalogs,content,products } from "./content.mjs";
import { assets } from "./media.mjs";
import { fail } from "./core.mjs";
const worker={
 async fetch(req,env){
  try{
   const ctx=await context(req,env);
   if(ctx.error)return ctx.error;
   if(ctx.resource==="products")return await products(req,env,ctx);
   if(ctx.resource==="assets")return await assets(req,env,ctx);
   if(ctx.resource==="formats"||ctx.resource==="places"||ctx.resource==="topics")return await catalogs(req,env,ctx);
   return await content(req,env,ctx);
  }catch{return fail("cloud unavailable",503);}
 }
};
export default worker;
