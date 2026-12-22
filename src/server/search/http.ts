import "server-only";

export type Problem = "rejected" | "permission" | "offline" | "busy" | "unreadable" | "missing";
export class SourceError extends Error {
  constructor(readonly kind: Problem, message: string) { super(message); }
}

/** A stand-in for tests and demos. Only this Mac is allowed, and no real key is read or sent to it. */
export function searchStandIn() {
  const url = process.env.TENTACLE_FAKE_SEARCH_URL;
  if (url && !/^http:\/\/127\.0\.0\.1:\d+$/.test(url)) throw new Error("TENTACLE_FAKE_SEARCH_URL must be on 127.0.0.1");
  return url;
}

/** The real address, or the same path on the stand-in with the host in front. */
export function reach(address: string) {
  const fake = searchStandIn();
  const url = new URL(address);
  return fake ? `${fake}/${url.host}${url.pathname}${url.search}` : url.href;
}

function refused(who: string, status: number) {
  if (status === 401) return new SourceError("rejected", `${who} didn't accept this key. Copy it again.`);
  if (status === 403) return new SourceError("permission", `This key isn't allowed to read this in ${who}.`);
  if (status === 404) return new SourceError("missing", `${who} can't find this.`);
  if (status === 429) return new SourceError("busy", `${who} asked Tentacle to slow down. Try again later.`);
  if (status >= 500) return new SourceError("offline", `${who} has a problem right now. Try again later.`);
  return new SourceError("unreadable", `${who} refused the request (${status}).`);
}

type Ask = { token?: string; query?: Record<string, string>; /** Only for requests that read but need a body. */ body?: string; type?: string };

export async function ask(who: string, address: string, { token, query, body, type }: Ask = {}): Promise<Response> {
  const url = new URL(reach(address));
  for (const [name, value] of Object.entries(query ?? {})) url.searchParams.set(name, value);
  const headers = { ...(token && { Authorization: `Bearer ${token}` }), ...(type && { "Content-Type": type }) };
  let response: Response;
  try {
    response = await fetch(url, { method: body === undefined ? "GET" : "POST", body, headers, signal: AbortSignal.timeout(25_000), redirect: "error", cache: "no-store" });
  } catch {
    throw new SourceError("offline", `Can't reach ${who}. Check your internet connection.`);
  }
  if (!response.ok) throw refused(who, response.status);
  return response;
}

export async function askJson<T>(who: string, address: string, options?: Ask): Promise<T> {
  const response = await ask(who, address, options);
  try { return await response.json() as T; } catch { throw new SourceError("unreadable", `${who} sent an answer Tentacle can't read.`); }
}

/** For numbers that are nice to have: null when this key can't read them, while a dead key or connection still stops the read. */
export async function optional<T>(work: Promise<T>): Promise<T | null> {
  try { return await work; } catch (error) {
    if (error instanceof SourceError && ["permission", "missing", "unreadable"].includes(error.kind)) return null;
    throw error;
  }
}

/** Runs `work` over a list, a few at a time. */
export async function inTurns<T, R>(items: T[], size: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = Array.from({ length: items.length });
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) { const i = next++; results[i] = await work(items[i]); }
  }));
  return results;
}
