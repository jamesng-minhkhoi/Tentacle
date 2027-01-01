import { afterAll, beforeAll, expect, mock, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, truncateSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { starterFormats } from "@/lib/starter-formats";
import type { Product } from "@/lib/types";
import nextConfig from "../next.config";

mock.module("server-only", () => ({}));
const { all, run } = await import("@/server/db");
const { saveProduct } = await import("@/server/db/products");
const { saveFormat } = await import("@/server/db/create");
const { loadComposer } = await import("@/features/publishing/composer-data");
const { assetCommands } = await import("@/cli/assets");
const { change } = await import("@/cli/change");
const { imports } = await import("@/cli/import");
const { importAssets } = await import("@/server/asset-import");
const { importDrafts } = await import("@/server/draft-import");
const previous = process.env.TENTACLE_DATA_DIR;
const dir = mkdtempSync(join(tmpdir(), "tentacle-import-"));
const photos = join(dir,"photos");
const file = join(dir,"posts.json");
const product: Product = { id: "test", slug: "test", name: "Test", folderPath: dir, siteUrl: "https://apps.apple.com/app/demo/id123456",
  appleCampaign: "123", repoUrl: null, modules: ["posts"], icon: null, createdAt: 1 };
const media = () => readdirSync(join(dir,"media"));
const post = { key: "launch", channels: ["threads"], language: "en", format: "Question", hook: "Why?", parts: [{ text: product.siteUrl }] };
const write = (...posts: unknown[]) => writeFileSync(file, JSON.stringify({ version: 1, posts }));

beforeAll(async () => {
  process.env.TENTACLE_DATA_DIR = dir;
  await saveProduct(product);
  await saveProduct({ ...product, id: "other", name: "Other", slug: "other" });
  for (const service of ["threads","youtube"]) await run("INSERT INTO channel(id,organization_id,service,name,display_name,product_id,timezone,schedule) VALUES(?,?,?,?,?,?,?,?)",
    [service,"org",service,"name","display",product.id,"UTC","[]"]);
  mkdirSync(photos);
  const bytes = await sharp({ create: { width: 5, height: 5, channels: 3, background: "red" } }).png().toBuffer();
  for (const name of ["one.png","two.png",".hidden.png"]) writeFileSync(join(photos,name),bytes);
  symlinkSync(join(photos,"one.png"),join(photos,"link.png"));
  symlinkSync(photos,join(dir,"alias"));
  writeFileSync(join(dir,"claude"),"#!/bin/sh\ntouch \"$TENTACLE_DATA_DIR/called\"\nexit 1\n",{ mode: 0o700 });
});

afterAll(() => {
  if (previous === undefined) delete process.env.TENTACLE_DATA_DIR;
  else process.env.TENTACLE_DATA_DIR = previous;
  rmSync(dir, { recursive: true, force: true });
});

test("refused sources never write a valid sibling", async () => {
  writeFileSync(join(dir,"bad.jpg"),"not a picture");
  writeFileSync(join(dir,"broken.png"),Buffer.concat([Buffer.from("89504e470d0a1a0a","hex"),Buffer.alloc(48)]));
  writeFileSync(join(dir,"huge.png"),"");
  truncateSync(join(dir,"huge.png"),20*1024*1024+1);
  for (const path of ["photos/link.png","photos/.hidden.png","alias/one.png","bad.jpg","broken.png","huge.png"]) {
    await expect(importAssets("test",[join(photos,"one.png"),join(dir,path)],{},false)).rejects.toHaveProperty("issues");
  }
  await expect(importAssets("test",Array(201).fill(join(photos,"one.png")),{},true)).rejects.toThrow("200");
  expect(media()).toEqual([]);
  expect(await all("SELECT * FROM asset")).toEqual([]);
});

test("preview, import, reuse by ID and explicit Undo", async () => {
  const preview = await importAssets("test",[photos],{},true);
  expect(preview.items.map(i => i.status)).toEqual(["new","duplicate"]);
  expect(preview.skipped).toHaveLength(2);
  expect(media()).toEqual([]);
  const child = Bun.spawn([process.execPath,"--conditions","react-server","src/cli/main.ts","assets","import","test",photos,"--json"],{
    env: { TENTACLE_DATA_DIR:dir, TENTACLE_CWD:dir, PATH:dir + ":/usr/bin:/bin" },stdout:"pipe",stderr:"inherit" });
  expect(await new Response(child.stdout).json()).toMatchObject({ ok:true,data:preview });
  expect(await child.exited).toBe(0);
  expect(existsSync(join(dir,"called"))).toBe(false);
  expect((await importAssets("test",[photos],{},false)).items.every(i=>i.status==="duplicate")).toBe(true);
  expect(media()).toHaveLength(1);
  const id = preview.items[0].id.slice(0,6);
  expect((await assetCommands.assets.run(["test"],{ find:"one" })).data).toMatchObject({assets:[{ language:null }]});
  await expect(change["draft add"].run(["other"],{ text:"wrong", asset:[id] })).rejects.toThrow();
  const saved = await change["draft add"].run(["test"],{ text:"a\n---\nb",asset:["2:"+id] });
  expect(saved.data).toMatchObject({ draft:{ parts:[{ media:[] },{ media:[{mime:"image/png"}] }] } });
  await expect(change["draft add"].run(["test"],{text:"a",asset:[id.slice(0,3)]})).rejects.toThrow();
  await assetCommands["assets remove"].run(["test",id],{});
  expect((await importAssets("test",[photos],{},false)).items[0].status).toBe("removed-before");
  await expect(change["draft add"].run(["test"],{text:"a",asset:[id]})).rejects.toThrow();
  await assetCommands["assets remove"].run(["test",id],{undo:true});
  expect(media()).toHaveLength(1);
});

test("unknown rules are visible and invalid manifests leave no partial drafts", async () => {
  expect((await imports.channels.run(["test"],{})).data).toMatchObject({channels:[{known:true,text:500},{known:false}]});
  const before = await all("SELECT * FROM draft");
  write(...Array.from({length:31},(_,i)=>({...post,key:String(i)})));
  await expect(importDrafts("test",file,false)).rejects.toThrow("30");
  writeFileSync(file,"");
  truncateSync(file,1024*1024+1);
  await expect(importDrafts("test",file,false)).rejects.toThrow("1 MB");
  write(post,post);
  await expect(importDrafts("test",file,false)).rejects.toThrow("unique");
  write(post,{ ...post,key:"bad",parts:[{text:"hello",assets:[{path:"file"}]}] });
  await expect(importDrafts("test",file,false)).rejects.toThrow("Unknown field");
  writeFileSync(file,'{"version":2,"version":1,"posts":[]}');
  await expect(importDrafts("test",file,false)).rejects.toThrow("Duplicate field");
  write(post,{...post,key:"long",parts:[{text:"x".repeat(501)},{text:"y".repeat(501)}]});
  await expect(importDrafts("test",file,false)).rejects.toMatchObject({issues:[{path:"long.parts[0]"},{path:"long.parts[1]"}]});
  expect(await all("SELECT * FROM draft")).toEqual(before);
});

test("tagged import is stable and edited, removed and sent rows stay untouched", async () => {
  const [{id}] = (await importAssets("test", [photos], {}, false)).items;
  write({...post,parts:[{...post.parts[0],assets:[{id}]}]});
  const preview = await importDrafts("test",file,true);
  const draft = preview.posts[0].id;
  expect(preview.warnings).toHaveLength(1);
  expect(await all("SELECT * FROM draft WHERE id=?",[draft])).toHaveLength(0);
  const result = async () => (await importDrafts("test",file,false)).posts[0].status;
  expect(await result()).toBe("created");
  expect(await result()).toBe("unchanged");
  expect(await all("SELECT * FROM batch")).toEqual([]);
  expect(await all("SELECT * FROM post")).toEqual([]);
  await run("UPDATE draft SET remix_id='old' WHERE id=?",[draft]);
  expect((await loadComposer({draft},product,[]))?.parts[0].text).toContain("pt=");
  await change["draft edit"].run(["test",draft],{text:"edited"});
  expect(await result()).toBe("conflict");
  await run("UPDATE draft SET removed_at=1 WHERE id=?",[draft]);
  expect(await result()).toBe("removed");
  await run("INSERT INTO post(id,group_id,product_id,channel_id,title,caption,media,state,created_at) VALUES('p',?,'test','threads','t','c','[]','published',1)",[draft]);
  expect(await result()).toBe("already-sent");
  expect(await all("SELECT caption,remix_id,removed_at FROM draft WHERE id=?",[draft])).toEqual([{caption:"edited",remix_id:"old",removed_at:1}]);
});

test("old route redirects and format examples stay out of the composer", async () => {
  expect(await nextConfig.redirects?.()).toContainEqual({source:"/p/:product/socials/remix",destination:"/p/:product/socials/formats",permanent:false});
  const format = starterFormats[0];
  await saveFormat(format);
  const data = await loadComposer({compose:"new",format:format.id},product,[]);
  expect(data?.formatName).toBe(format.name);
  expect(data?.parts.map(p=>p.text)).toEqual(["",""]);
});

test("overlapping imports create one file for the other product", async () => {
  const count = media().length;
  const save = () => importAssets("other", [join(photos,"one.png")], { language:"none" }, false);
  const results = await Promise.all([save(),save()]);
  expect(results.map(r => r.items[0].status).sort()).toEqual(["duplicate","new"]);
  expect(media()).toHaveLength(count+1);
  expect(await all("SELECT language FROM asset WHERE product_id='other'")).toEqual([{language:"none"}]);
});

test("stdin preview preserves legacy content and reports structured errors", async () => {
  await run("INSERT INTO remix_session(id,product_id,format_id,rounds,learned,created_at,updated_at) VALUES('legacy','test','fmt','[]','[]',1,1)");
  await run("INSERT INTO memory_item(id,product_id,part,text,evidence,created_at) VALUES('fact','test','context','saved','owner',1)");
  async function snapshot() {
    const rows = [];
    for (const table of ["draft","post","memory_item","format","asset","remix_session"]) rows.push(await all("SELECT * FROM " + table));
    return { rows, files:media() };
  }
  const before = await snapshot();
  async function check(input: unknown, code: number) {
    const child = Bun.spawn([process.execPath,"--no-env-file","--conditions","react-server","src/cli/main.ts","drafts","import","test","--file","-","--dry-run","--json"],{
      env:{ TENTACLE_DATA_DIR:dir, PATH:dir + ":/usr/bin:/bin" },stdin:Buffer.from(JSON.stringify(input)),stdout:"pipe",stderr:"inherit" });
    const result = await new Response(child.stdout).json();
    expect(await child.exited).toBe(code);
    return result;
  }
  expect(await check({version:1,posts:[{...post,key:"stdin"}]},0)).toMatchObject({ok:true,data:{dryRun:true,posts:[{status:"created"}]}});
  expect(await check({version:2,posts:[post]},1)).toMatchObject({ok:false,code:"manifest",issues:[{path:"file"}]});
  expect(await snapshot()).toEqual(before);
});
