import "server-only";

const minute = 60_000;
/** How long saved numbers count as fresh. Matched to how often each source really changes: see docs/prd/performance.md. */
export const freshFor = {
  buffer: 60 * minute, github: 60 * minute, revenuecat: 6 * 60 * minute, polar: 6 * 60 * minute, polarItems: 60 * minute, siteUp: 15 * minute, deploys: 60 * minute, search: 24 * 60 * minute,
} as const;
/** After a failed read, screens keep the saved numbers this long before asking again. */
export const retryAfter = 10 * minute;

type Shared = { running: Map<string, Promise<boolean>>; failed: Map<string, { at: number; error: unknown }> };
/** On globalThis, because screens and the background refresh are bundled apart and must not read the same source twice. */
const holder = globalThis as { tentacleReads?: Shared };
const shared = () => (holder.tentacleReads ??= { running: new Map(), failed: new Map() });

/**
 * The only way a screen or the background refresh may call an outside source. It does nothing while the saved numbers are fresh,
 * joins a read that is already running, and waits after a failure. `work` saves what it read and says if anything was saved.
 */
export async function readIfDue(key: string, every: number, fetchedAt: number | null, work: () => Promise<boolean>, now = Date.now()): Promise<boolean> {
  if (fetchedAt !== null && now - fetchedAt < every) return false;
  const { running, failed } = shared();
  const current = running.get(key);
  if (current) return current;
  const last = failed.get(key);
  // With nothing saved yet, someone is waiting on the screen, so Retry really retries.
  if (fetchedAt !== null && last && now - last.at < retryAfter) throw last.error;
  const read = work()
    .then((saved) => { failed.delete(key); return saved; }, (error: unknown) => { failed.set(key, { at: Date.now(), error }); throw error; })
    .finally(() => running.delete(key));
  running.set(key, read);
  return read;
}

/** For when the person changed something, such as a key, and the old failure no longer counts. */
export const forgetFailure = (key: string) => void shared().failed.delete(key);
