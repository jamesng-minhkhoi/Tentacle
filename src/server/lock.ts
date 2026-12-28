import "server-only";
import { UserError } from "./action";
import { newId, run } from "./db";

/** A process that dies keeps its lock this long. While work runs, the lock renews itself. */
const holdFor = 60_000;

/** One at a time, for the app and the `tentacle` command together. Waits up to `wait` ms for its turn, then throws `busy`. */
export async function withLock<T>(key: string, work: () => Promise<T>, { wait = 0, busy }: { wait?: number; busy: string }): Promise<T> {
  const owner = newId();
  const take = () => run(
    "INSERT INTO lock(key,owner,expires_at) VALUES(?,?,?) ON CONFLICT(key) DO UPDATE SET owner=excluded.owner, expires_at=excluded.expires_at WHERE lock.expires_at < ?",
    [key, owner, Date.now() + holdFor, Date.now()]);
  const until = Date.now() + wait;
  while (!(await take())) {
    if (Date.now() >= until) throw new UserError(busy);
    await new Promise((done) => setTimeout(done, 100));
  }
  const renew = setInterval(() => {
    run("UPDATE lock SET expires_at=? WHERE key=? AND owner=?", [Date.now() + holdFor, key, owner]).catch(console.error);
  }, holdFor / 4);
  try { return await work(); } finally {
    clearInterval(renew);
    await run("DELETE FROM lock WHERE key=? AND owner=?", [key, owner]);
  }
}
