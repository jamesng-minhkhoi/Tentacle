import { lstatSync, readdirSync, readlinkSync, renameSync, rmSync, symlinkSync, unlinkSync } from "node:fs";
import { dirname, join } from "node:path";

export const RELEASE_ID_RE = /^[0-9a-f]{7,12}-(\d{14})$/;

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** Release id format: `<short-sha>-<YYYYMMDDHHMMSS>`. */
export function makeReleaseId(shortSha: string, now = new Date()): string {
  const stamp = [
    now.getUTCFullYear(),
    pad(now.getUTCMonth() + 1),
    pad(now.getUTCDate()),
    pad(now.getUTCHours()),
    pad(now.getUTCMinutes()),
    pad(now.getUTCSeconds()),
  ].join("");
  return `${shortSha}-${stamp}`;
}

export function readCurrentTarget(currentLink: string): string | null {
  try {
    return readlinkSync(currentLink);
  } catch {
    return null;
  }
}

/** Atomically points `currentLink` at `target` via a temp symlink + rename. */
export function swapSymlinkAtomic(currentLink: string, target: string) {
  const tmp = join(dirname(currentLink), `.current.${process.pid}.${Date.now()}`);
  try {
    symlinkSync(target, tmp);
    renameSync(tmp, currentLink);
  } catch (error) {
    try {
      unlinkSync(tmp);
    } catch {
      // Ignore cleanup failure when rethrowing.
    }
    throw error;
  }
}

/** Keeps the newest `keep` matching release directories inside `releasesDir`. */
export function pruneReleases(releasesDir: string, keep = 3, protectedPath?: string | null) {
  const matches = readdirSync(releasesDir)
    .map((name) => {
      const m = RELEASE_ID_RE.exec(name);
      if (!m) return null;
      const fullPath = join(releasesDir, name);
      if (!lstatSync(fullPath).isDirectory()) return null;
      return { name, stamp: m[1], fullPath };
    })
    .filter((entry): entry is { name: string; stamp: string; fullPath: string } => entry !== null)
    .sort((a, b) => (a.stamp < b.stamp ? 1 : a.stamp > b.stamp ? -1 : b.name.localeCompare(a.name)));

  for (const old of matches.slice(keep)) {
    if (protectedPath && old.fullPath === protectedPath) continue;
    rmSync(old.fullPath, { recursive: true, force: true });
  }
}

export async function waitForHealth(url: string, timeoutMs = 30_000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { redirect: "manual" });
      if (res.status === 200) return true;
    } catch {
      // Server may still be starting.
    }
    await Bun.sleep(500);
  }
  return false;
}
