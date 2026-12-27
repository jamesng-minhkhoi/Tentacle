type MacBinding = {
  fetch(input: Request): Promise<Response>;
};

export type WorkerEnv = {
  MAC: MacBinding;
};

const STRIPPED_PREFIXES = ["x-forwarded-", "x-middleware-", "x-tentacle-", "cf-access-"] as const;
const STRIPPED_EXACT = new Set(["forwarded", "x-real-ip"]);
const UNAVAILABLE = "Tentacle can't reach the Mac right now. Check that it is on and online.";

function shouldStripHeader(name: string): boolean {
  const lower = name.toLowerCase();
  if (STRIPPED_EXACT.has(lower)) return true;
  return STRIPPED_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

/** Builds the outgoing tunnel request with client-sent proxy headers stripped. */
export function buildForwardRequest(request: Request): Request {
  const url = new URL(request.url);
  const target = `http://${url.host}${url.pathname}${url.search}`;
  const headers = new Headers();
  request.headers.forEach((value, key) => {
    if (!shouldStripHeader(key)) headers.set(key, value);
  });
  headers.set("x-tentacle-remote", "1");
  const clientIp = request.headers.get("cf-connecting-ip");
  if (clientIp !== null) headers.set("cf-connecting-ip", clientIp);
  else headers.delete("cf-connecting-ip");
  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  return new Request(target, {
    method: request.method,
    headers,
    body: hasBody ? request.body : null,
    redirect: "manual",
  });
}

const worker = {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    try {
      return await env.MAC.fetch(buildForwardRequest(request));
    } catch {
      return new Response(UNAVAILABLE, {
        status: 503,
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }
  },
};

export default worker;
