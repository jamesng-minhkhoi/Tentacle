import { validTimeZone } from "@/lib/posting-hours";
import { addDays, dayKey, wallTime } from "@/lib/when";
import { UserError } from "../action";
import { all, newId, one, type Row } from "../db";

export const recipes = ["pr-hygiene", "aso", "seo", "marketing"];
type Schedule = { zone: string; at_time: string; weekday: number | null };
type Job = Schedule & { id: string; revision: number };

export function latestSlot(plan: Schedule, now: number) {
  const today = dayKey(now, plan.zone);
  const hours = plan.weekday === null ? 18 : 72;
  for (let back = 0; back <= 4; back++) {
    const wall = Date.parse(addDays(today, -back) + "T" + plan.at_time + ":00Z");
    if (plan.weekday !== null && new Date(wall).getUTCDay() !== plan.weekday) continue;
    // Test offsets on both sides of a clock change. Round trips exclude missing minutes.
    const candidates = [-86400000, 0, 86400000].map(delta => wall + (wall + delta - wallTime(wall + delta, plan.zone)));
    const slot = Math.min(...candidates.filter(at => wallTime(at, plan.zone) === wall));
    if (slot <= now && now - slot <= hours * 3600000) return slot;
  }
  return null;
}

export function required(row: Row | null) {
  if (!row) throw new UserError("Missing record or invalid state for this operation.");
  return row;
}

const visible = "product_id IN (SELECT id FROM product WHERE removed_at IS NULL)";
export const jobs = () => all(`SELECT * FROM autopilots WHERE ${visible} ORDER BY product_id,recipe`);
export async function showJob(id: string) {
  const job = required(await one(`SELECT * FROM autopilots WHERE id=? AND ${visible}`, [id]));
  return { ...job, runs: await all("SELECT id,state,slot,reason FROM autopilot_runs WHERE job=? ORDER BY rowid DESC LIMIT 20", [id]) };
}

export async function configure(target: { product: string; recipe: string } | { id: string }, plan: Schedule, budget = 3) {
  const { zone, at_time, weekday } = plan;
  if (!validTimeZone(zone) || !/^[A-Za-z]/.test(zone) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(at_time))
    throw new UserError("Use an IANA zone and HH:MM.");
  if (weekday !== null && (!Number.isInteger(weekday) || weekday < 0 || weekday > 6)) throw new UserError("Use weekday 0–6.");
  if (!Number.isInteger(budget) || budget < 1 || budget > 5) throw new UserError("Use a budget of 1–5.");
  const args = [zone, at_time, weekday, budget];
  if ("id" in target) return required(await one(`UPDATE autopilots SET zone=?,at_time=?,weekday=?,budget=?,
    revision=revision+1,enabled_at=NULL WHERE id=? AND ${visible} RETURNING *`, [...args,target.id]));
  if (!recipes.includes(target.recipe)) throw new UserError(`Choose ${recipes.join(", ")}.`);
  return required(await one(`INSERT INTO autopilots(id,recipe,zone,at_time,weekday,budget,product_id)
    SELECT ?,?,?,?,?,?,id FROM product WHERE id=? AND removed_at IS NULL
    ON CONFLICT(product_id,recipe) DO NOTHING RETURNING *`, [newId(),target.recipe,...args,target.product]));
}

export async function enable(id: string, on: boolean) {
  return required(await one(`UPDATE autopilots SET revision=revision+1,
    enabled_at=CASE WHEN ? THEN coalesce(enabled_at,unixepoch()*1000) END WHERE id=? AND ${visible} RETURNING *`, [+on,id]));
}

export async function trial(id: string, dry: boolean) {
  if (dry !== true) throw new UserError("Only --try runs are allowed.");
  return required(await one(`INSERT INTO autopilot_runs(id,job,budget) SELECT ?,id,budget FROM autopilots
    WHERE id=? AND ${visible} ON CONFLICT DO NOTHING RETURNING *`, [newId(),id]));
}

export async function tick(now = Date.now()) {
  const queued = [];
  const plans = await all(`SELECT * FROM autopilots WHERE enabled_at IS NOT NULL AND ${visible}`);
  for (const plan of plans as Job[]) {
    const slot = latestSlot(plan, now);
    if (slot === null) continue;
    const row = await one(`INSERT INTO autopilot_runs(id,job,budget,slot) SELECT ?,id,budget,? FROM autopilots
      WHERE id=? AND revision=? AND enabled_at<=? AND ${visible} ON CONFLICT DO NOTHING RETURNING id`,
      [newId(),slot,plan.id,plan.revision,slot]);
    if (row) queued.push(row.id);
  }
  return queued;
}
