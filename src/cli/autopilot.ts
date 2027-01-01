import { UserError } from "@/server/action";
import { configure, enable, jobs, showJob, trial } from "@/server/autopilot/jobs";
import { preflight, start, status } from "@/server/autopilot/runner";
import { cancel, logs, retry, showRun } from "@/server/autopilot/runs";
import { asText, type Command, type Values } from "./command";
import { findProduct } from "./find";

const string = { type:"string" } as const;
const flag = { type:"boolean" } as const;
const schedule = { zone:string, at:string, weekday:string, budget:string };
const timing = " --zone AREA/CITY --at HH:MM [--weekday 0-6] [--budget 1-5]";
const simulation = { trusted:flag, eligible:flag, account:string };
const flags = " --trusted --eligible --account ready|expired|quota|offline";

function plan(v: Values) {
  return { zone:asText(v.zone) ?? "", at_time:asText(v.at) ?? "",
    weekday:v.weekday === undefined ? null : Number(asText(v.weekday)?.trim() || NaN) };
}

function fixture(v: Values) {
  return { trusted:v.trusted === true, eligible:v.eligible === true, account:asText(v.account) ?? "" };
}

function command(usage: string, about: string, count: number,
  action: (id: string, values: Values, recipe: string) => Promise<unknown>, options?: Command["options"]): Command {
  return { usage, about, options, async run(words, values) {
    if (words.length !== count) throw new UserError("Use tentacle " + usage);
    const data = await action(words[0],values,words[1]);
    return { data, text: JSON.stringify(data,null,2) };
  }};
}

export const autopilotCommands = {
  "autopilot list": command("autopilot list","List local jobs.",0,jobs),
  "autopilot show": command("autopilot show ID","Show a job and its latest runs.",1,showJob),
  "autopilot create": command("autopilot create PRODUCT RECIPE" + timing,"Create a paused fake job for pr-hygiene, aso, seo or marketing.",2,
    async (slug,v,recipe) => configure({ product:(await findProduct(slug)).id, recipe },plan(v),Number(v.budget ?? 3)),schedule),
  "autopilot edit": command("autopilot edit ID" + timing,"Replace schedule and budget, then leave paused.",1,
    (id,v) => configure({ id },plan(v),Number(v.budget ?? 3)),schedule),
  "autopilot enable": command("autopilot enable ID","Enable scheduling.",1,id => enable(id,true)),
  "autopilot pause": command("autopilot pause ID","Pause future scheduling.",1,id => enable(id,false)),
  "autopilot run": command("autopilot run ID --try","Queue a local dry run.",1,(id,v) => trial(id,v.try === true),{ try:flag }),
  "run show": command("run show ID","Show run status and preview.",1,showRun),
  "run logs": command("run logs ID","Show step attempts.",1,logs),
  "run cancel": command("run cancel ID","Cancel active work.",1,cancel),
  "run retry-step": command("run retry-step ID","Requeue within the attempt budget.",1,retry),
  "runner status": command("runner status","Show the last fake check-in.",0,status),
  "runner preflight": command("runner preflight" + flags,"Check synthetic eligibility only.",0,
    async (_,v) => ({ provider:"fake", status:preflight(fixture(v)) }),simulation),
  "runner start": command("runner start" + flags,"Tick and process pending fake work once.",0,(_,v) => start(fixture(v)),simulation),
};
