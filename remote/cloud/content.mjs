import { exact,fail,guard,idPattern,json,mutate,nonempty,page,parse,scoped,string } from "./core.mjs";
const draftFields="id,title,caption,media,channel_ids,format_name,language,hook,source,more,joined,created_at,updated_at";
const knowledgeFields="id,part,text,evidence,channel,scope,topic,languages,hours,created_at";
const model={
 drafts:{table:"draft",columns:draftFields},
 knowledge:{table:"memory_item",columns:knowledgeFields}
};
const validDraft=b=>nonempty(b.title,150)&&string(b.caption);
const validKnowledge=b=>nonempty(b.part,80)&&nonempty(b.text,10000)&&nonempty(b.evidence,1000);
async function read(req,env,ctx){
 const {resource,product,id}=ctx;
 const {table,columns}=model[resource];
 const sql="SELECT "+columns+" FROM "+table+" WHERE product_id=? AND removed_at IS NULL"+(resource==="knowledge"?" AND part!='pass'":"");
 if(id){
  const row=await scoped(sql+" AND id=?",env,product,id).first();
  return row?json(row):fail("not found",404);
 }
 return page(req,env,sql,[product]);
}
async function draftCreate(req,env,ctx,b){
 if(!exact(b,["id","title","caption"])||!validDraft(b))return fail("invalid draft");
 return mutate(req,env,ctx,[b.id,b.title,b.caption],
  "INSERT INTO draft(id,product_id,title,caption,media,channel_ids,created_at,updated_at,source) SELECT ?,?,?,?,'[]','[]',?,?,NULL WHERE "+guard+" ON CONFLICT DO NOTHING",
  [b.id,ctx.product,b.title,b.caption,Date.now(),Date.now()],{id:b.id,title:b.title,caption:b.caption},201);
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
  if(!exact(b,["title","caption"])||!validDraft(b))return fail("invalid draft");
  return mutate(req,env,ctx,[b.title,b.caption],"UPDATE draft SET title=?,caption=?,updated_at=? WHERE product_id=? AND id=? AND removed_at IS NULL AND "+guard,[b.title,b.caption,Date.now(),product,id],{id,title:b.title,caption:b.caption});
 }
 if(!exact(b,["part","text","evidence"])||!validKnowledge(b))return fail("invalid knowledge");
 return mutate(req,env,ctx,[b.part,b.text,b.evidence],"UPDATE memory_item SET part=?,text=?,evidence=? WHERE product_id=? AND id=? AND removed_at IS NULL AND "+guard,[b.part,b.text,b.evidence,product,id],{id,part:b.part,text:b.text,evidence:b.evidence});
}
export async function content(req,env,ctx){
 if(ctx.action)return fail("not found",404);
 if(req.method==="GET")return read(req,env,ctx);
 if(req.method==="POST"&&!ctx.id)return create(req,env,ctx);
 if(req.method==="PATCH"&&ctx.id)return patch(req,env,ctx);
 if(req.method==="DELETE"&&ctx.id)return mutate(req,env,ctx,null,"UPDATE "+model[ctx.resource].table+" SET removed_at=? WHERE product_id=? AND id=? AND removed_at IS NULL AND "+guard,[Date.now(),ctx.product,ctx.id],{id:ctx.id,removed:true});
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
