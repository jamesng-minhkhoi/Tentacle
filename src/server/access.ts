import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isLocalRequest } from "@/lib/local-request";
import {
  isSession,
  parseAccess,
  verifyPassword,
  type AccessRecord,
} from "./access-crypto";
import { dataDir } from "./paths";

export {
  isSession,
  isValidHost,
  makeAccess,
  makeSession,
  parseAccess,
  PASSWORD_MAX,
  PASSWORD_MIN,
  SESSION_COOKIE,
  SESSION_DAYS,
  SESSION_MS,
  verifyPassword,
  type AccessRecord,
} from "./access-crypto";

const REMOTE_HEADERS = ["cf-ray", "cf-connecting-ip", "cf-worker", "x-tentacle-remote"] as const;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_PER_IP = 5;
const MAX_TOTAL = 50;
const MAX_IPS = 1000;
const MAX_CONCURRENT_HASHES = 2;

type LimiterState = {
  ips: Map<string, number[]>;
  total: number[];
  activeHashes: number;
};

const LIMITER_KEY = Symbol.for("tentacle.access.limiter");

function getLimiter(): LimiterState {
  const store = globalThis as typeof globalThis & { [LIMITER_KEY]?: LimiterState };
  if (!store[LIMITER_KEY]) {
    store[LIMITER_KEY] = { ips: new Map(), total: [], activeHashes: 0 };
  }
  return store[LIMITER_KEY];
}

function pruneTimes(times: number[], now: number): number[] {
  return times.filter((t) => now - t < WINDOW_MS);
}

function pruneIps(ips: Map<string, number[]>, now: number) {
  for (const [key, times] of ips) {
    const kept = pruneTimes(times, now);
    if (kept.length === 0) ips.delete(key);
    else if (kept.length !== times.length) ips.set(key, kept);
  }
}

/** Reads `<dataDir()>/access.json` on each call so a new password works without a restart. */
export function readAccess(): AccessRecord | null {
  try {
    const raw = readFileSync(/*turbopackIgnore: true*/ join(dataDir(), "access.json"), "utf8");
    if (raw.length > 4096) return null;
    return parseAccess(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** True when any tunnel/edge header marks this request as coming from outside the Mac. */
export function cameThrough(headers: Headers): boolean {
  return REMOTE_HEADERS.some((name) => headers.has(name));
}

/** Remote host/origin rule: exact host match, `https://<host>` origin on writes and when sent. */
export function isOwnPage(headers: Headers, write: boolean, access: AccessRecord): boolean {
  const host = headers.get("host");
  if (!host || host !== access.host) return false;
  const origin = headers.get("origin");
  if (origin !== null) return origin === `https://${access.host}`;
  return !write;
}

/** Single access decision shared by proxy and server actions. Fails closed everywhere. */
export async function isAllowed({
  headers,
  cookie,
  write,
}: {
  headers: Headers;
  cookie?: string | null;
  write: boolean;
}): Promise<boolean> {
  if (!cameThrough(headers)) {
    return isLocalRequest({ host: headers.get("host"), origin: headers.get("origin"), write });
  }
  const access = readAccess();
  if (!access || !isOwnPage(headers, write, access)) return false;
  return isSession(access, cookie);
}

function reserveAttempt(addr: string, now: number): boolean {
  const state = getLimiter();
  state.total = pruneTimes(state.total, now);
  pruneIps(state.ips, now);
  if (state.activeHashes >= MAX_CONCURRENT_HASHES) return false;
  if (state.total.length >= MAX_TOTAL) return false;
  const entry = state.ips.get(addr) ?? [];
  if (entry.length >= MAX_PER_IP) return false;
  if (!state.ips.has(addr) && state.ips.size >= MAX_IPS) return false;
  entry.push(now);
  state.ips.set(addr, entry);
  state.total.push(now);
  state.activeHashes += 1;
  return true;
}

function releaseSuccess(addr: string, now: number) {
  const state = getLimiter();
  state.ips.delete(addr);
  const idx = state.total.indexOf(now);
  if (idx !== -1) state.total.splice(idx, 1);
}

/** Rate-limited password check. Counts the try before the slow hash and caps concurrent hashes at 2. */
export async function trySignIn(
  access: AccessRecord,
  password: string,
  ip: string | null | undefined,
  options: { now?: number; verify?: (record: AccessRecord, input: string) => Promise<boolean> } = {},
): Promise<"ok" | "wrong" | "limited"> {
  const now = options.now ?? Date.now();
  const verify = options.verify ?? verifyPassword;
  const addr = ip?.trim() || "unknown";
  if (!reserveAttempt(addr, now)) return "limited";
  const state = getLimiter();
  try {
    const matched = await verify(access, password);
    if (!matched) return "wrong";
    releaseSuccess(addr, now);
    return "ok";
  } finally {
    state.activeHashes -= 1;
  }
}

/** Clears the in-memory sign-in limiter (for tests). */
export function resetLimiter() {
  const state = getLimiter();
  state.ips.clear();
  state.total = [];
  state.activeHashes = 0;
}
