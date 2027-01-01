import { createHash } from "node:crypto";
import { all, one, run } from "../db";
import { required } from "./jobs";

type Lease = { id: string; worker: string; fence: number };
const leaseKey = ({id, worker, fence}: Lease) => [id,worker,fence];
const held = "id=? AND worker=? AND fence=? AND state='running' AND expires>unixepoch()";
const safe = "dry=1 AND NOT EXISTS (SELECT 1 FROM outward_actions WHERE run_id=autopilot_runs.id)";
const expired = "state='running' AND expires<=unixepoch()";
const eligible = `(state='queued' OR (${expired})) AND ${safe} AND job IN
  (SELECT a.id FROM autopilots a JOIN product p ON p.id=a.product_id WHERE p.removed_at IS NULL)`;

export async function pending() {
  await run(`UPDATE autopilot_runs SET state='exhausted',reason='expired',expires=NULL
    WHERE ${expired} AND fence>=budget AND ${safe}`);
  return all(`SELECT id FROM autopilot_runs WHERE ${eligible} ORDER BY rowid`);
}

export async function claim(id: string, worker: string) {
  return await one(`UPDATE autopilot_runs SET state='running',worker=?,fence=fence+1,expires=unixepoch()+300,reason=NULL
    WHERE id=? AND fence<budget AND ${eligible} RETURNING id,worker,fence,expires`, [worker,id]) as Lease | null;
}

export const renew = (lease: Lease) => one(`UPDATE autopilot_runs SET expires=unixepoch()+300
  WHERE ${held} RETURNING expires`, leaseKey(lease));

const hash = (body: string) => createHash("sha256").update(body).digest("hex");
type Result = { body: string } | { error: "quota" | "offline" | "reauth" | "billing" | "failed" };

export function finish(lease: Lease, result: Result) {
  const reason = "error" in result ? result.error : null;
  const body = "body" in result ? result.body : null;
  const state = reason === null ? "done" : reason === "failed" ? "failed" : "waiting";
  return one(`UPDATE autopilot_runs SET state=CASE WHEN ?!='done' AND fence>=budget THEN 'exhausted' ELSE ? END,
    reason=?,output=?,digest=?,expires=NULL WHERE ${held} AND ${safe} RETURNING *`,
    [state,state,reason,body,body === null ? null : hash(body),...leaseKey(lease)]);
}

export const showRun = async (id: string) => required(await one("SELECT * FROM autopilot_runs WHERE id=?", [id]));
export async function logs(id: string) {
  const current = await showRun(id);
  const attempts = await all("SELECT * FROM step_attempts WHERE run_id=? ORDER BY fence", [id]);
  return { current, attempts };
}

export async function retry(id: string) {
  return required(await one(`UPDATE autopilot_runs SET state='queued',reason=NULL,worker=NULL
    WHERE id=? AND state IN ('waiting','failed','queued') AND fence>0 AND fence<budget AND ${safe} RETURNING *`, [id]));
}

export async function cancel(id: string) {
  return required(await one(`UPDATE autopilot_runs SET state='cancelled',reason=NULL,expires=NULL
    WHERE id=? AND state IN ('queued','running','waiting','failed') AND ${safe} RETURNING *`, [id]));
}

export function approve(id: string, digest: string) {
  return one(`INSERT INTO approvals SELECT run_id,digest,unixepoch() FROM artifacts
    WHERE run_id=? AND digest=? ON CONFLICT DO NOTHING RETURNING *`, [id,digest]);
}

// Reserve before any future adapter call. A lost response leaves UNKNOWN, never retryable.
export function reserveOutward(id: string, body: string) {
  return one(`INSERT INTO outward_actions(run_id,digest)
    SELECT a.run_id,a.digest FROM artifacts a JOIN approvals p USING(run_id,digest)
    JOIN autopilot_runs r ON r.id=a.run_id
    WHERE r.state='done' AND r.dry=0 AND a.run_id=? AND a.digest=? AND a.body=?
    ON CONFLICT DO NOTHING RETURNING *`, [id,hash(body),body]);
}
