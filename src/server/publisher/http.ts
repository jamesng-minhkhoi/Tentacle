import "server-only";
import { readSecret } from "../secrets";
import { PublishError } from ".";

/** A stand-in Buffer for tests and demos. Only this Mac is allowed, and the real key is never read or sent to it. */
function standIn() {
  const url = process.env.TENTACLE_FAKE_BUFFER_URL;
  if (url && !/^http:\/\/127\.0\.0\.1:\d+$/.test(url)) throw new Error("TENTACLE_FAKE_BUFFER_URL must be on 127.0.0.1");
  return url;
}

export const secretName = "buffer-api-key";
export const apiUrl = () => standIn() ?? "https://api.buffer.com";
export const uploadUrl = () => `${standIn() ?? "https://uploads.buffer.com"}/uploads`;
export const usesStandIn = () => Boolean(standIn());

async function bearer(key?: string) {
  const token = key ?? (standIn() ? "stand-in" : await readSecret(secretName));
  if (!token) throw new PublishError("unauthorized", "Buffer isn't connected yet.");
  return `Bearer ${token}`;
}

const neverSent = new Set(["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "ENETUNREACH", "EHOSTUNREACH", "UND_ERR_CONNECT_TIMEOUT"]);

export async function call(url: string, init: { headers: Record<string, string>; body: BodyInit; key?: string; timeout?: number }): Promise<Response> {
  const authorization = await bearer(init.key);
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST", headers: { ...init.headers, Authorization: authorization }, body: init.body,
      signal: AbortSignal.timeout(init.timeout ?? 25_000), redirect: "error", cache: "no-store",
    });
  } catch (error) {
    const code = (error as { cause?: { code?: string } }).cause?.code ?? "";
    if (neverSent.has(code)) throw new PublishError("offline", "Can't reach Buffer. Check your internet connection.");
    throw new PublishError("unknown", "Buffer didn't answer in time.");
  }
  if (response.status === 401 || response.status === 403) throw new PublishError("unauthorized", "Buffer didn't accept the API key. It may have expired, or it's missing a permission.");
  if (response.status === 429) throw new PublishError("rate-limited", "Buffer's request limit is reached. Try again a little later.");
  return response;
}

type GraphReply = { data?: Record<string, unknown> | null; errors?: { message: string; extensions?: { code?: string } }[] };

function graphError(code: string | undefined): PublishError {
  if (code === "UNAUTHORIZED" || code === "FORBIDDEN") return new PublishError("unauthorized", "Buffer didn't accept the API key. It may have expired, or it's missing a permission.");
  if (code === "RATE_LIMIT_EXCEEDED") return new PublishError("rate-limited", "Buffer's request limit is reached. Try again a little later.");
  if (code === "NOT_FOUND") return new PublishError("missing", "Buffer can't find this post any more.");
  if (code === "GRAPHQL_VALIDATION_FAILED" || code === "BAD_USER_INPUT") return new PublishError("rejected", "Buffer didn't understand the request.");
  return new PublishError("unknown", "Buffer had a problem.");
}

/** Null when the answer isn't JSON, like a gateway's error page. The log says what came instead, never its words. */
async function readReply(query: string, variables: object, key?: string) {
  const response = await call(apiUrl(), { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query, variables }), key });
  const body = await response.text().catch(() => "");
  try { return { response, reply: JSON.parse(body) as GraphReply }; } catch {
    console.error("Buffer sent no JSON", response.status, response.headers.get("content-type") ?? "no type", `${body.length} characters`);
    return null;
  }
}

export async function graphql<T>(query: string, variables: object, key?: string): Promise<T> {
  // Asking again is safe for a read. A change may have gone through, so it is never repeated here.
  const isRead = !/^\s*mutation\b/.test(query);
  const answer = await readReply(query, variables, key) ?? (isRead ? await readReply(query, variables, key) : null);
  if (!answer) throw new PublishError("unknown", "Buffer had a problem on its side. Try again in a few minutes.");
  const { response, reply } = answer;
  if (reply.errors?.length) {
    // Buffer's own words help when something is off; they never contain the key.
    console.error("Buffer error", reply.errors.map((e) => `${e.extensions?.code}: ${e.message}`).join("; "));
    throw graphError(reply.errors[0].extensions?.code);
  }
  if (!response.ok || !reply.data) throw new PublishError("unknown", "Buffer had a problem.");
  return reply.data as T;
}
