import { expect, test } from "bun:test";
import worker, { buildForwardRequest } from "../remote/worker";

test("buildForwardRequest builds http URL with host, path and search and sets redirect manual", () => {
  const incoming = new Request("https://tentacle.example/p/demo/socials?tab=queue", {
    method: "POST",
    headers: { "content-type": "application/json", "cf-connecting-ip": "203.0.113.10" },
    body: JSON.stringify({ ok: true }),
  });

  const outgoing = buildForwardRequest(incoming);
  expect(outgoing.url).toBe("http://tentacle.example/p/demo/socials?tab=queue");
  expect(outgoing.method).toBe("POST");
  expect(outgoing.redirect).toBe("manual");
  expect(outgoing.headers.get("content-type")).toBe("application/json");
  expect(outgoing.headers.get("x-tentacle-remote")).toBe("1");
  expect(outgoing.headers.get("cf-connecting-ip")).toBe("203.0.113.10");
});

test("buildForwardRequest strips spoofed forwarding, middleware, tentacle and cf-access headers", () => {
  const incoming = new Request("https://tentacle.example/", {
    headers: {
      "x-forwarded-for": "127.0.0.1",
      "x-forwarded-host": "localhost",
      "x-forwarded-proto": "http",
      forwarded: "for=127.0.0.1",
      "x-real-ip": "127.0.0.1",
      "x-middleware-subrequest": "proxy",
      "x-tentacle-remote": "0",
      "x-tentacle-extra": "spoof",
      "cf-access-jwt-assertion": "fake",
      "user-agent": "browser",
    },
  });

  const outgoing = buildForwardRequest(incoming);
  for (const name of [
    "x-forwarded-for",
    "x-forwarded-host",
    "x-forwarded-proto",
    "forwarded",
    "x-real-ip",
    "x-middleware-subrequest",
    "x-tentacle-extra",
    "cf-access-jwt-assertion",
  ]) {
    expect(outgoing.headers.has(name)).toBe(false);
  }
  expect(outgoing.headers.get("x-tentacle-remote")).toBe("1");
  expect(outgoing.headers.get("cf-connecting-ip")).toBeNull();
  expect(outgoing.headers.get("user-agent")).toBe("browser");
});

test("worker returns 503 plain text with no-store when MAC binding fails", async () => {
  const res = await worker.fetch(new Request("https://tentacle.example/"), {
    MAC: { fetch: async () => { throw new Error("tunnel offline"); } },
  });
  expect(res.status).toBe(503);
  expect(res.headers.get("cache-control")).toBe("no-store");
  expect(await res.text()).toBe("Tentacle can't reach the Mac right now. Check that it is on and online.");
});
