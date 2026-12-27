import { afterAll, beforeEach, expect, mock, test } from "bun:test";
import { mkdtempSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NextRequest } from "next/server";

mock.module("server-only", () => ({}));

const dataDir = mkdtempSync(join(tmpdir(), "tentacle-proxy-"));
const previousDir = process.env.TENTACLE_DATA_DIR;
process.env.TENTACLE_DATA_DIR = dataDir;

const { makeAccess, makeSession, SESSION_COOKIE } = await import("@/server/access");
const { proxy } = await import("@/proxy");

const HOST = "tentacle.example";
const record = await makeAccess(HOST, "correct-horse-battery-staple");
const session = makeSession(record);

const isNext = (res: Response) => res.headers.get("x-middleware-next") === "1";

function writeAccess() {
  writeFileSync(join(dataDir, "access.json"), JSON.stringify(record), { mode: 0o600 });
}

function clearAccess() {
  try {
    unlinkSync(join(dataDir, "access.json"));
  } catch {
    // Already removed.
  }
}

function makeReq(path: string, { method = "GET", headers = {}, cookie }: { method?: string; headers?: Record<string, string>; cookie?: string } = {}) {
  const h = new Headers(headers);
  if (cookie) h.set("cookie", `${SESSION_COOKIE}=${cookie}`);
  return new NextRequest(`http://127.0.0.1:4310${path}`, { method, headers: h });
}

function expectRemoteHeaders(res: Response) {
  expect(res.headers.get("x-frame-options")).toBe("DENY");
  expect(res.headers.get("referrer-policy")).toBe("same-origin");
  expect(res.headers.get("x-robots-tag")).toBe("noindex");
  expect(res.headers.get("strict-transport-security")).toBe("max-age=31536000");
}

beforeEach(writeAccess);

afterAll(() => {
  rmSync(dataDir, { recursive: true, force: true });
  if (previousDir === undefined) delete process.env.TENTACLE_DATA_DIR;
  else process.env.TENTACLE_DATA_DIR = previousDir;
});

test("local allowed request passes through without remote headers", async () => {
  const res = await proxy(makeReq("/", { headers: { host: "127.0.0.1:4310" } }));
  expect(isNext(res)).toBe(true);
  expect(res.headers.get("strict-transport-security")).toBeNull();
});

test("local foreign host and remote without access.json are denied 403", async () => {
  const foreign = await proxy(makeReq("/", { headers: { host: "evil.example" } }));
  expect(foreign.status).toBe(403);
  expect(await foreign.text()).toBe("Tentacle only answers its owner.");
  expect(foreign.headers.get("cache-control")).toBe("no-store");

  clearAccess();
  const remote = await proxy(makeReq("/", { headers: { host: HOST, "x-tentacle-remote": "1", accept: "text/html" } }));
  expect(remote.status).toBe(403);
  expect(remote.headers.get("cache-control")).toBe("no-store");
  expectRemoteHeaders(remote);
});

test("remote request with valid session passes through with security headers and keeps /media cache", async () => {
  const page = await proxy(makeReq("/", { headers: { host: HOST, "cf-ray": "1" }, cookie: session }));
  expect(isNext(page)).toBe(true);
  expect(page.headers.get("cache-control")).toBe("private, no-store");
  expectRemoteHeaders(page);

  const media = await proxy(makeReq("/media/a.png", { headers: { host: HOST, "cf-ray": "1" }, cookie: session }));
  expect(isNext(media)).toBe(true);
  expect(media.headers.get("cache-control")).toBeNull();
  expectRemoteHeaders(media);
});

test("exact /sign-in on own remote host is allowed without a session", async () => {
  const get = await proxy(makeReq("/sign-in", { headers: { host: HOST, "x-tentacle-remote": "1", accept: "text/html" } }));
  expect(isNext(get)).toBe(true);
  expectRemoteHeaders(get);

  const post = await proxy(makeReq("/sign-in", { method: "POST", headers: { host: HOST, origin: `https://${HOST}`, "x-tentacle-remote": "1" } }));
  expect(isNext(post)).toBe(true);
  expectRemoteHeaders(post);
});

test("/sign-in/x and /sign-in with a foreign host do not bypass the gate", async () => {
  const nestedHtml = await proxy(makeReq("/sign-in/x", { headers: { host: HOST, "x-tentacle-remote": "1", accept: "text/html" } }));
  expect(nestedHtml.status).toBe(307);
  expect(nestedHtml.headers.get("location")).toBe(`https://${HOST}/sign-in`);
  expect(nestedHtml.headers.get("cache-control")).toBe("no-store");
  expectRemoteHeaders(nestedHtml);

  const nestedPost = await proxy(makeReq("/sign-in/x", { method: "POST", headers: { host: HOST, origin: `https://${HOST}`, "x-tentacle-remote": "1" } }));
  expect(nestedPost.status).toBe(403);

  const foreign = await proxy(makeReq("/sign-in", { headers: { host: "evil.example", "x-tentacle-remote": "1", accept: "text/html" } }));
  expect(foreign.status).toBe(403);
  expect(foreign.headers.get("cache-control")).toBe("no-store");
});

test("unauthenticated remote HTML GET/HEAD redirect relatively; RSC, non-HTML, POST and spoofed local return 403", async () => {
  for (const method of ["GET", "HEAD"]) {
    const res = await proxy(makeReq("/settings", { method, headers: { host: HOST, "x-tentacle-remote": "1", accept: "text/html" } }));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe(`https://${HOST}/sign-in`);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expectRemoteHeaders(res);
  }

  const rsc = await proxy(makeReq("/", { headers: { host: HOST, "x-tentacle-remote": "1", accept: "text/html", rsc: "1" } }));
  expect(rsc.status).toBe(403);

  const json = await proxy(makeReq("/media/a.png", { headers: { host: HOST, "x-tentacle-remote": "1", accept: "image/png" } }));
  expect(json.status).toBe(403);

  const post = await proxy(makeReq("/", { method: "POST", headers: { host: HOST, origin: `https://${HOST}`, "x-tentacle-remote": "1" } }));
  expect(post.status).toBe(403);

  const spoofedLocal = await proxy(makeReq("/", { headers: { host: "127.0.0.1:4310", "cf-ray": "1", accept: "text/html" } }));
  expect(spoofedLocal.status).toBe(403);
});
