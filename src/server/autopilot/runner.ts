import { UserError } from "../action";
import { newId, one, run } from "../db";
import { tick } from "./jobs";
import { claim, finish, pending } from "./runs";

type Fixture = { trusted: boolean; eligible: boolean; account: string };

export function preflight(input: Fixture) {
  if (input.trusted !== true) return "untrusted";
  if (input.eligible !== true) return "billing";
  switch (input.account) {
    case "expired": return "reauth";
    case "quota": return "quota";
    case "offline": return "offline";
    case "ready": return "ready";
    default: throw new UserError("Use a fake account state of ready, expired, quota or offline.");
  }
}

export async function status() {
  return await one(`SELECT id,status,seen,unixepoch()-seen AS seconds_ago FROM runners WHERE id='fake'`)
    ?? { id:"fake", status:"offline" };
}

export async function start(input: Fixture) {
  const state = preflight(input);
  await run(`INSERT INTO runners VALUES ('fake',?,unixepoch())
    ON CONFLICT(id) DO UPDATE SET status=excluded.status,seen=excluded.seen`, [state]);
  if (state === "untrusted" || state === "billing") throw new UserError("Fake runner blocked by " + state + ".");
  const queued = await tick();
  const worker = newId();
  const results = [];
  for (const row of await pending()) {
    const lease = await claim(String(row.id),worker);
    if (!lease) continue;
    const result = state === "ready" ? { body: "Synthetic preview for run " + lease.id } : { error: state } as const;
    const saved = await finish(lease,result);
    if (saved) results.push(saved);
  }
  return { provider:"fake", state, queued, results };
}
