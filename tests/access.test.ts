import { afterAll, beforeEach, expect, mock, test } from "bun:test";
import { mkdtempSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

mock.module("server-only", () => ({}));
mock.module("next/cache", () => ({ revalidatePath: () => undefined }));

let currentHeaders = new Headers({ host: "127.0.0.1:4310", origin: "http://127.0.0.1:4310" });
let currentCookie: string | undefined;

mock.module("next/headers", () => ({
  headers: async () => currentHeaders,
  cookies: async () => ({
    get: (name: string) => (name === "__Host-tentacle" && currentCookie !== undefined ? { name, value: currentCookie } : undefined),
    set: () => undefined,
  }),
}));

const dataDir = mkdtempSync(join(tmpdir(), "tentacle-access-"));
const previousDir = process.env.TENTACLE_DATA_DIR;
process.env.TENTACLE_DATA_DIR = dataDir;

const access = await import("@/server/access");
const { act } = await import("@/server/action");

const HOST = "tentacle.example";
const PASSWORD = "correct-horse-battery-staple";
const record = await access.makeAccess(HOST, PASSWORD);

function writeAccessFile(value: unknown) {
  writeFileSync(join(dataDir, "access.json"), JSON.stringify(value), { mode: 0o600 });
}

function clearAccessFile() {
  try {
    unlinkSync(join(dataDir, "access.json"));
  } catch {
    // Already removed.
  }
}

beforeEach(() => {
  access.resetLimiter();
  currentCookie = undefined;
  currentHeaders = new Headers({ host: "127.0.0.1:4310", origin: "http://127.0.0.1:4310" });
  writeAccessFile(record);
});

afterAll(() => {
  rmSync(dataDir, { recursive: true, force: true });
  if (previousDir === undefined) delete process.env.TENTACLE_DATA_DIR;
  else process.env.TENTACLE_DATA_DIR = previousDir;
});

test("local requests are allowed without a session", async () => {
  expect(await access.isAllowed({ headers: new Headers({ host: "127.0.0.1:4310" }), write: false })).toBe(true);
  expect(await access.isAllowed({ headers: new Headers({ host: "localhost:4310", origin: "http://localhost:4310" }), write: true })).toBe(true);
});

test("local host with any outside header is denied without a session", async () => {
  for (const header of ["cf-ray", "cf-connecting-ip", "cf-worker", "x-tentacle-remote"]) {
    const h = new Headers({ host: "127.0.0.1:4310", origin: "http://127.0.0.1:4310", [header]: "1" });
    expect(access.cameThrough(h)).toBe(true);
    expect(await access.isAllowed({ headers: h, write: false })).toBe(false);
    expect(await access.isAllowed({ headers: h, write: true })).toBe(false);
  }
});

test("missing or malformed access.json denies all remote requests", async () => {
  clearAccessFile();
  expect(access.readAccess()).toBeNull();
  const h = new Headers({ host: HOST, "x-tentacle-remote": "1" });
  expect(await access.isAllowed({ headers: h, cookie: access.makeSession(record), write: false })).toBe(false);
  writeAccessFile({ host: HOST, salt: "bad", hash: "bad", sessionKey: "bad" });
  expect(access.readAccess()).toBeNull();
});

test("valid session is allowed and tampered, expired, junk or wrong-key sessions are denied", async () => {
  const now = 1_800_000_000_000;
  const good = access.makeSession(record, now);
  const [exp, nonce, sig] = good.split(".");
  expect(access.isSession(record, good, now)).toBe(true);

  const flip = (part: string) => (part[0] === "A" ? "B" : "A") + part.slice(1);
  expect(access.isSession(record, `${Number(exp) + 1}.${nonce}.${sig}`, now)).toBe(false);
  expect(access.isSession(record, `${exp}.${flip(nonce)}.${sig}`, now)).toBe(false);
  expect(access.isSession(record, `${exp}.${nonce}.${flip(sig)}`, now)).toBe(false);
  expect(access.isSession(record, good, now + access.SESSION_MS)).toBe(false);
  expect(access.isSession(record, good, now - 1000)).toBe(false);
  expect(access.isSession(record, "not-a-session", now)).toBe(false);
  expect(access.isSession(record, "", now)).toBe(false);
  expect(access.isSession(record, null, now)).toBe(false);

  const other = { ...record, sessionKey: Buffer.alloc(32, 7).toString("base64url") };
  expect(access.isSession(other, good, now)).toBe(false);

  const h = new Headers({ host: HOST, origin: `https://${HOST}`, "x-tentacle-remote": "1" });
  expect(await access.isAllowed({ headers: h, cookie: access.makeSession(record), write: true })).toBe(true);
});

test("new password creates a new sessionKey and invalidates old sessions", async () => {
  const oldSession = access.makeSession(record);
  const rotated = await access.makeAccess(HOST, PASSWORD);
  expect(rotated.sessionKey).not.toBe(record.sessionKey);
  expect(access.isSession(rotated, oldSession)).toBe(false);
  expect(access.isSession(rotated, access.makeSession(rotated))).toBe(true);
});

test("remote host and origin rules reject foreign host, cross-site origin, http origin and write without origin", async () => {
  const cookie = access.makeSession(record);
  const denied: Array<[Headers, boolean]> = [
    [new Headers({ host: "other.example", origin: "https://other.example", "x-tentacle-remote": "1" }), true],
    [new Headers({ host: HOST, origin: "https://evil.example", "x-tentacle-remote": "1" }), true],
    [new Headers({ host: HOST, origin: `http://${HOST}`, "x-tentacle-remote": "1" }), false],
    [new Headers({ host: HOST, "x-tentacle-remote": "1" }), true],
    [new Headers({ host: HOST, origin: "", "x-tentacle-remote": "1" }), false],
  ];
  for (const [h, write] of denied) {
    expect(await access.isAllowed({ headers: h, cookie, write })).toBe(false);
  }
  expect(await access.isAllowed({ headers: new Headers({ host: HOST, "x-tentacle-remote": "1" }), cookie, write: false })).toBe(true);
});

test("password check accepts right password and rejects wrong or too short", async () => {
  expect(await access.verifyPassword(record, PASSWORD)).toBe(true);
  expect(await access.verifyPassword(record, "wrong-password-1234")).toBe(false);
  expect(await access.verifyPassword(record, "short")).toBe(false);
});

test("limiter caps per address, total, clears on success and resets after 15 minutes", async () => {
  const now = 1_800_000_000_000;
  const wrong = async () => false;
  const right = async () => true;

  for (let i = 0; i < 5; i += 1) {
    expect(await access.trySignIn(record, "x", "198.51.100.1", { now, verify: wrong })).toBe("wrong");
  }
  expect(await access.trySignIn(record, "x", "198.51.100.1", { now, verify: right })).toBe("limited");
  expect(await access.trySignIn(record, "x", "198.51.100.1", { now: now + 15 * 60 * 1000, verify: right })).toBe("ok");

  // Success clears that address's count.
  for (let i = 0; i < 4; i += 1) {
    expect(await access.trySignIn(record, "x", "198.51.100.2", { now, verify: wrong })).toBe("wrong");
  }
  expect(await access.trySignIn(record, "x", "198.51.100.2", { now, verify: right })).toBe("ok");
  expect(await access.trySignIn(record, "x", "198.51.100.2", { now, verify: wrong })).toBe("wrong");

  // Total cap across all addresses (50 wrong tries).
  access.resetLimiter();
  for (let i = 0; i < 50; i += 1) {
    const ip = `203.0.113.${i}`;
    expect(await access.trySignIn(record, "x", ip, { now, verify: wrong })).toBe("wrong");
  }
  expect(await access.trySignIn(record, "x", "203.0.113.200", { now, verify: right })).toBe("limited");
});

test("limiter allows only 2 hashes at once in parallel", async () => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  let active = 0;
  let maxActive = 0;
  const slowWrong = async () => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await gate;
    active -= 1;
    return false;
  };

  const pending = Array.from({ length: 6 }, () => access.trySignIn(record, "x", "198.51.100.9", { verify: slowWrong }));
  await Promise.resolve();
  release();
  const results = await Promise.all(pending);

  expect(maxActive).toBe(2);
  expect(results.filter((r) => r === "wrong")).toHaveLength(2);
  expect(results.filter((r) => r === "limited")).toHaveLength(4);
});

test("act() allows local requests, refuses remote without a session, and allows remote with a valid session", async () => {
  expect(await act(async () => "local")).toEqual({ ok: true, data: "local" });

  currentHeaders = new Headers({ host: HOST, origin: `https://${HOST}`, "cf-ray": "abc" });
  expect(await act(async () => "nope")).toEqual({ ok: false, error: "Sign in again to do this." });

  currentCookie = access.makeSession(record);
  expect(await act(async () => "remote")).toEqual({ ok: true, data: "remote" });
});
