import { afterAll, beforeAll, expect, mock, test } from "bun:test";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

mock.module("server-only", () => ({}));
const { all, run } = await import("@/server/db");
const { configure, enable, latestSlot, tick, trial } = await import("@/server/autopilot/jobs");
const { approve, cancel, claim, finish, logs, pending, renew, reserveOutward, retry, showRun } = await import("@/server/autopilot/runs");
const { preflight } = await import("@/server/autopilot/runner");
const dir = mkdtempSync(join(tmpdir(),"tentacle-autopilot-"));
const previous = process.env.TENTACLE_DATA_DIR;
const plan = { zone:"UTC", at_time:"09:00", weekday:null };
const job = async (recipe:string,budget=3) => String((await configure({ product:"p",recipe },plan,budget)).id);
const expire = (id:string) => run("UPDATE autopilot_runs SET expires=unixepoch() WHERE id=?", [id]);

beforeAll(async () => {
  process.env.TENTACLE_DATA_DIR = dir;
  await run("INSERT INTO product(id,slug,name,folder_path,areas,created_at) VALUES('p','demo','Demo',?,'[]',1)",[dir]);
});
afterAll(() => {
  if (previous === undefined) delete process.env.TENTACLE_DATA_DIR;
  else process.env.TENTACLE_DATA_DIR = previous;
  rmSync(dir,{ recursive:true,force:true });
});

test("DST gaps skip, folds run once, replay windows are inclusive", () => {
  const ny = { ...plan, zone:"America/New_York" };
  expect(latestSlot({...ny,at_time:"02:30"},Date.parse("2026-03-08T08:00Z"))).toBeNull();
  expect(latestSlot({...ny,at_time:"01:30"},Date.parse("2026-11-01T06:45Z"))).toBe(Date.parse("2026-11-01T05:30Z"));
  const monday = Date.parse("2026-12-28T09:00Z");
  for (const [weekday,hours] of [[null,18],[1,72]] as const) {
    const limit = monday + hours*3600000;
    expect(latestSlot({...plan,weekday},limit)).toBe(monday);
    expect(latestSlot({...plan,weekday},limit+1)).toBeNull();
  }
});

test("restart ticks deduplicate completed slots and respect pause",async () => {
  const key = await job("aso");
  await enable(key,true);
  const now = Date.parse("2099-01-01T10:00Z");
  const [id] = await tick(now);
  expect(id).toBeString();
  expect(await tick(now+86400000)).toEqual([]);
  await finish((await claim(String(id),"a"))!,{body:"ok"});
  expect(await tick(now)).toEqual([]);
  await enable(key,false);
  expect(await tick(now+86400000)).toEqual([]);
});

test("20 contenders, expiry before takeover, stale fence, exact bytes and UNKNOWN",async () => {
  const id = String((await trial(await job("seo"),true)).id);
  const winners = (await Promise.all(Array.from({length:20},(_,i) => claim(id,String(i))))).filter(Boolean);
  expect(winners).toHaveLength(1);
  const first = winners[0]!;
  expect(await renew(first)).toBeTruthy();
  await expire(id);
  expect(await renew(first)).toBeNull();
  expect(await finish(first,{body:"late"})).toBeNull();
  const next = (await claim(id,first.worker))!;
  expect(next.fence).toBe(first.fence+1);
  expect(await finish(first,{body:"late"})).toBeNull();
  expect(await renew(first)).toBeNull();
  const body = "Lời chào";
  const done = await finish(next,{body});
  expect((await logs(id)).attempts.map(a => a.outcome)).toEqual(["expired","done"]);
  expect(await approve(id,"wrong")).toBeNull();
  expect(await approve(id,String(done!.digest))).toBeTruthy();
  expect(await reserveOutward(id,body)).toBeNull();
  // Simulate a future non-dry ledger row. No adapter exists.
  await run("UPDATE autopilot_runs SET dry=0 WHERE id=?",[id]);
  expect(await reserveOutward(id,body+" ")).toBeNull();
  expect(await reserveOutward(id,body)).toMatchObject({state:"UNKNOWN"});
  expect(await reserveOutward(id,body)).toBeNull();
  await expect(retry(id)).rejects.toThrow();
  expect(await claim(id,"other")).toBeNull();
});

test("retry is idempotent, final crash exhausts budget, cancellation invalidates lease",async () => {
  const key = await job("pr-hygiene",2);
  await expect(trial(key,false)).rejects.toThrow("--try");
  const id = String((await trial(key,true)).id);
  await finish((await claim(id,"a"))!,{error:"failed"});
  await retry(id);
  await retry(id);
  expect((await claim(id,"a"))?.fence).toBe(2);
  await expire(id);
  await pending();
  expect((await showRun(id)).state).toBe("exhausted");
  await expect(retry(id)).rejects.toThrow();
  const other = String((await trial(key,true)).id);
  const lease = (await claim(other,"b"))!;
  await cancel(other);
  expect(await finish(lease,{body:"late"})).toBeNull();
});

async function cli(...args:string[]) {
  const child = Bun.spawn([process.execPath,"--conditions","react-server","src/cli/main.ts",...args,"--json"],{
    env:{ TENTACLE_DATA_DIR:dir, HOME:dir, PATH:dir, OPENAI_API_KEY:"decoy", ANTHROPIC_API_KEY:"decoy" },
    stdout:"pipe",stderr:"inherit"
  });
  const reply = await new Response(child.stdout).json();
  expect(await child.exited).toBe(reply.ok ? 0 : 1);
  return reply;
}

test("CLI fake preflight, quota wait and explicit resume without tools", async () => {
  for (const exe of ["codex","claude"]) writeFileSync(join(dir,exe),'#!/bin/sh\necho called > "$HOME/called"\n',{mode:0o700});
  expect(preflight({trusted:false,eligible:true,account:"ready"})).toBe("untrusted");
  expect(preflight({trusted:true,eligible:false,account:"ready"})).toBe("billing");
  const flags = ["--trusted","--eligible","--account"];
  expect((await cli("runner","preflight",...flags,"expired")).data.status).toBe("reauth");
  const key = (await cli("autopilot","create","demo","marketing","--zone","UTC","--at","15:00")).data.id;
  expect((await cli("autopilot","run",key)).ok).toBe(false);
  const id = (await cli("autopilot","run",key,"--try")).data.id;
  expect((await cli("runner","start","--account","ready")).ok).toBe(false);
  expect((await showRun(id)).fence).toBe(0);
  expect((await cli("runner","start",...flags,"quota")).data.results[0]).toMatchObject({state:"waiting",reason:"quota"});
  expect((await cli("runner","start",...flags,"ready")).data.results).toEqual([]);
  await cli("run","retry-step",id);
  await cli("runner","start",...flags,"ready");
  expect((await cli("run","logs",id)).data.current).toMatchObject({state:"done",dry:1,fence:2});
  const interrupted = String((await trial(key,true)).id);
  const lost = (await claim(interrupted,"interrupted"))!;
  await expire(interrupted);
  expect((await cli("runner","start",...flags,"ready")).data.results[0]).toMatchObject({id:interrupted,state:"done",fence:2});
  expect(await finish(lost,{body:"late"})).toBeNull();
  expect(existsSync(join(dir,"called"))).toBe(false);
  expect(await all("SELECT * FROM draft")).toEqual([]);
});
