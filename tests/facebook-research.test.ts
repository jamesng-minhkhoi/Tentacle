import { afterAll, beforeAll, expect, mock, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
mock.module("server-only",()=>({}));
const { all, run } = await import("@/server/db");
const { saveProduct } = await import("@/server/db/products");
const { ensureStarterFormats } = await import("@/server/formats");
const { researchCommands } = await import("@/cli/research");
const previous = process.env.TENTACLE_DATA_DIR;
const dir = mkdtempSync(join(tmpdir(),"tentacle-facebook-research-"));
const path = join(dir,"research.json");
const date = new Date().toISOString().slice(0,10);
const post = { kind:"post",url:"https://www.facebook.com/groups/fixture/posts/123/",checked:date,note:"Synthetic fixture only; no real post claim." };
const group = { kind:"group-rule",url:"https://www.facebook.com/groups/fixture/about/",checked:date,note:"Synthetic fixture rule." };
const parts = [{label:"Hook",hint:"Concrete problem",example:"Fixture example"}];
const format = (language:string) => ({id:"fb-research-fixture-"+language, name:"Fixture "+language,type:"screenshot",language,why:"Observed pattern; no conversion claim",parts,sources:[post],visual:"screenshots"});
const rule = (language:string) => ({id:"fb-research-rule-"+language,language,text:"Check group rules; real images",sources:[group]});
const manifest = {version:1,formats:[format("en"),format("vi")],rules:[rule("en"),rule("vi")]};
const write = (data:unknown) => writeFileSync(path,JSON.stringify(data));
const cmd = (name="one",apply=false) => researchCommands["research import"].run([name],{file:path,apply});
const invoke = async (language:string, channel="facebook") => {
  const child = Bun.spawn([process.execPath,"--conditions","react-server","src/cli/main.ts","formats","one","--channel",channel,"--language",language,"--json"],{env:{TENTACLE_DATA_DIR:dir,TENTACLE_CWD:dir,PATH:process.env.PATH ?? ""},stdout:"pipe",stderr:"inherit"});
  const json = await new Response(child.stdout).json();
  expect(await child.exited).toBe(0);
  return json.data;
};
beforeAll(async ()=>{
  process.env.TENTACLE_DATA_DIR=dir;
  for(const id of ["one","two"]) await saveProduct({id,slug:id,name:id,folderPath:dir,siteUrl:null,repoUrl:null,modules:["posts"],icon:null,createdAt:1,languages:["en","vi"]});
  await ensureStarterFormats();
});
afterAll(()=>{
  if(previous===undefined) delete process.env.TENTACLE_DATA_DIR; else process.env.TENTACLE_DATA_DIR=previous;
  rmSync(dir,{recursive:true,force:true});
});
test("preview, import, repeat, language isolation and global format scope", async()=>{
  const baseline=await all("SELECT * FROM format WHERE channel!='facebook' ORDER BY id");
  write(manifest);
  expect((await cmd()).data).toMatchObject({preview:true,records:Array(4).fill({status:"would-create"})});
  expect(await all("SELECT * FROM format WHERE channel='facebook'")).toEqual([]);
  expect((await cmd("one",true)).data).toMatchObject({preview:false,records:Array(4).fill({status:"created"})});
  expect((await cmd("one",true)).data).toMatchObject({records:Array(4).fill({status:"unchanged"})});
  expect((await cmd("two",true)).data).toMatchObject({records:[{status:"unchanged"},{status:"unchanged"},{status:"created"},{status:"created"}]});
  expect(await all("SELECT * FROM format WHERE channel!='facebook' ORDER BY id")).toEqual(baseline);
  for(const lang of ["en","vi"]){
    const data=await invoke(lang);
    expect(data.formats).toHaveLength(1);
    expect(data.formats[0]).toMatchObject({id:"fb-research-fixture-"+lang,languages:[lang]});
    expect(JSON.parse(data.formats[0].source).sources).toHaveLength(1);
    expect(data.researchRules).toHaveLength(1);
    expect(data.researchRules[0].languages).toEqual([lang]);
  }
  const threads=await invoke("en","threads");
  expect(threads.formats.length).toBeGreaterThan(0);
  expect(threads.researchRules).toBeUndefined();
  for(const table of ["channel","draft","post","batch","autopilots","autopilot_runs","outward_actions"]) expect(await all("SELECT * FROM "+table)).toEqual([]);
});
test("invalid metadata, duplicate records, and changed or removed IDs are rejected atomically",async()=>{
  const count=(await all("SELECT * FROM format WHERE channel='facebook'")).length;
  for(const bad of [
    {...format("en"),language:"zzzzz"},
    {...format("en"),language:"EN"},
    {...format("en"),sources:[group]},
    {...format("en"),sources:[{...post,url:"https://example.org/groups/f/posts/123/"}]},
    {...format("en"),sources:[{...post,url:"https://www.facebook.com/groups/f/posts/123/?token=x"}]},
    {...format("en"),sources:[post,post]},
    {...format("en"),sources:[{...post,checked:"2099-01-01"}]},
  ]) {
    write({version:1,formats:[format("fr"),bad],rules:[]});
    await expect(cmd("one",true)).rejects.toThrow();
  }
  write({version:1,formats:[format("fr"),format("fr")],rules:[]});
  await expect(cmd("one",true)).rejects.toThrow("duplicate");
  write({version:1,formats:[format("fr")],rules:[rule("fr"),rule("fr")]});
  await expect(cmd("one",true)).rejects.toThrow("duplicate");
  writeFileSync(path,'{"version":2,"version":1,"formats":[],"rules":[]}');
  await expect(cmd("one",true)).rejects.toThrow();
  write({version:1,formats:[format("fr"),{...format("en"),name:"changed"}],rules:[]});
  await expect(cmd("one",true)).rejects.toThrow("conflict");
  expect(await all("SELECT * FROM format WHERE channel='facebook'")).toHaveLength(count);
  await run("UPDATE format SET removed_at=? WHERE id=?",[Date.now(),format("en").id]);
  write(manifest);
  await expect(cmd("one",true)).rejects.toThrow("conflict");
  expect(await all("SELECT * FROM format WHERE id=? AND removed_at IS NOT NULL",[format("en").id])).toHaveLength(1);
});
