import { constants } from "node:fs";
import { createHash } from "node:crypto";
import { open } from "node:fs/promises";
import { UserError } from "@/server/action";

export type Row = Record<string, unknown>;
export type CloudConfig = { origin: string; token: string; expiresAt: number };
export type Transport = (request: Request) => Promise<Response>;
export type Resource = "knowledge" | "formats" | "assets" | "places" | "topics" | "drafts";
const idPattern = /^[a-zA-Z0-9_:-]{1,100}$/;
const invalid = () => new UserError("Cloud returned an invalid or incomplete response.");
const configError = () => new UserError("Cloud access is not configured. Use the owner-authorized cloud credential handoff.");

export function row(value: unknown): Row {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw invalid();
  return value as Row;
}

function originOf(value: unknown): string {
  if (typeof value !== "string") throw configError();
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash || url.port) throw configError();
  if (!url.hostname.includes(".") || /^[0-9.]+$/.test(url.hostname)) throw configError();
  return url.origin;
}

function verifyConfig(value: unknown, expected: string): CloudConfig {
  const c = row(value);
  const origin = originOf(c.origin);
  if (origin !== originOf(expected) || typeof c.token !== "string" || c.token.length < 8 || c.token.length > 8000 || /[\s\x00-\x1f]/.test(c.token)) throw configError();
  if (typeof c.expiresAt !== "number" || !Number.isSafeInteger(c.expiresAt) || c.expiresAt <= Date.now() || c.expiresAt > Date.now() + 86_400_000) throw configError();
  return { origin, token: c.token, expiresAt: c.expiresAt };
}

/** Enrollment is a separate owner-only operation. Read only an existing protected, origin-bound handoff. */
export async function loadCloudConfig(env: Record<string, string | undefined> = process.env): Promise<CloudConfig> {
  const path = env.TENTACLE_CLOUD_CREDENTIAL_FILE;
  const origin = env.TENTACLE_CLOUD_ORIGIN;
  if (!path || !origin || !path.startsWith("/") || typeof process.getuid !== "function") throw configError();
  try {
    const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW);
    try {
      const stat = await file.stat();
      if (!stat.isFile() || stat.uid !== process.getuid() || (stat.mode & 0o077) !== 0 || stat.size > 16_384) throw configError();
      const buffer = Buffer.alloc(16_385);
      const { bytesRead } = await file.read(buffer, 0, buffer.length, 0);
      if (!bytesRead || bytesRead > 16_384) throw configError();
      return verifyConfig(JSON.parse(buffer.subarray(0, bytesRead).toString("utf8")), origin);
    } finally { await file.close(); }
  } catch { throw configError(); }
}

async function boundedBytes(response: Response, max: number): Promise<Buffer> {
  if (!response.body) throw invalid();
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > max) { await reader.cancel(); throw invalid(); }
      chunks.push(value);
    }
    return Buffer.concat(chunks);
  } finally { reader.releaseLock(); }
}
function checkStatus(response: Response) {
  if (!response.ok) throw new UserError(response.status === 401 || response.status === 403 ? "Cloud authorization refused." : "Cloud request failed. No local fallback was used.");
}
async function responseJson(response: Response): Promise<unknown> {
  checkStatus(response);
  if (response.headers.get("content-type")?.split(";")[0] !== "application/json") throw invalid();
  try { return JSON.parse((await boundedBytes(response, 2_000_000)).toString("utf8")); } catch { throw invalid(); }
}

function rows(value: unknown, cap: number): Row[] {
  if (!Array.isArray(value) || value.length > cap) throw invalid();
  return value.map(row);
}

function validId(value: unknown): value is string {
  return typeof value === "string" && idPattern.test(value);
}

export function createCloudClient(config: CloudConfig, transport: Transport = request => fetch(request)) {
  const { origin, token, expiresAt } = verifyConfig(config, config.origin);
  async function request(path: string, query?: URLSearchParams, accept = "application/json", write?: { method: "POST" | "PATCH" | "DELETE"; key: string; body?: Record<string, unknown> }, head = false) {
    if (Date.now() >= expiresAt) throw configError();
    const url = new URL(path, origin);
    if (url.origin !== origin) throw configError();
    if (query) url.search = query.toString();
    try {
      return await transport(new Request(url, { method: write?.method ?? (head ? "HEAD" : "GET"), headers: { authorization: "Bearer " + token, accept, ...(write ? { "idempotency-key": write.key } : {}), ...(write?.body ? { "content-type": "application/json" } : {}) }, ...(write?.body ? { body: JSON.stringify(write.body) } : {}), redirect: "error", signal: AbortSignal.timeout(30_000) }));
    } catch { throw new UserError("Cloud request failed. No local fallback was used."); }
  }
  const get = async (path: string, query?: URLSearchParams) => responseJson(await request(path, query));
  return {
    async products() {
      const result = rows(await get("/v1/products"), 100);
      const ids = result.map(r => r.id);
      if (!ids.every(validId) || new Set(ids).size !== ids.length) throw invalid();
      return result;
    },
    async draft(productId: string, id: string) {
      if (!validId(productId) || !validId(id)) throw invalid();
      const data = row(await get("/v1/products/" + productId + "/drafts/" + id));
      if (data.id !== id) throw invalid();
      return data;
    },
    async writeDraft(productId: string, id: string, method: "POST" | "PATCH" | "DELETE", key: string, body?: Record<string, unknown>) {
      if (!validId(productId) || !validId(id) || !validId(key)) throw new UserError("Use explicit product, draft ID and request key.");
      const path = "/v1/products/" + productId + "/drafts" + (method === "POST" ? "" : "/" + id);
      const response = await request(path, undefined, "application/json", { method, key, body: method === "POST" ? { ...body, id } : body });
      const data = row(await responseJson(response));
      if (data.id !== id) throw invalid();
      return data;
    },
    async verifyMedia(productId: string, assetId: string, expected: { size: number; mime: string }) {
      if (!validId(productId) || !validId(assetId) || !Number.isSafeInteger(expected.size) || expected.size < 1 || expected.size > 32 * 1024 * 1024 ||
        !["image/png", "image/jpeg", "image/webp", "video/mp4", "video/quicktime"].includes(expected.mime)) throw invalid();
      const res = await request("/v1/products/" + productId + "/assets/" + assetId, undefined, expected.mime, undefined, true);
      checkStatus(res);
      if (res.status !== 200 || res.headers.get("content-type") !== expected.mime || Number(res.headers.get("content-length")) !== expected.size) throw invalid();
    },
    async download(productId: string, assetId: string, expected: { sha256: string; size: number; mime: string }) {
      if (!validId(productId) || !validId(assetId) || !/^[a-f0-9]{64}$/.test(expected.sha256) ||
          !Number.isSafeInteger(expected.size) || expected.size < 1 || expected.size > 32 * 1024 * 1024 ||
          !["image/png", "image/jpeg", "image/webp", "video/mp4", "video/quicktime"].includes(expected.mime)) throw new UserError("No verified downloadable media within the 32 MiB limit.");
      const res = await request("/v1/products/" + encodeURIComponent(productId) + "/assets/" + encodeURIComponent(assetId), undefined, expected.mime);
      checkStatus(res);
      if (res.status !== 200 || res.headers.get("content-type") !== expected.mime || Number(res.headers.get("content-length")) !== expected.size) throw invalid();
      const bytes = await boundedBytes(res, expected.size).catch(() => { throw invalid(); });
      if (bytes.length !== expected.size || createHash("sha256").update(bytes).digest("hex") !== expected.sha256) throw invalid();
      return bytes;
    },
    async all(productId: string, resource: Resource) {
      if (!validId(productId)) throw invalid();
      const out: Row[] = [];
      const seen = new Set<string>();
      let cursor: string | null = null;
      const path = "/v1/products/" + encodeURIComponent(productId) + "/" + resource;
      for (let page = 0; page < 100; page++) {
        const query = new URLSearchParams({ limit: "100", ...(cursor === null ? {} : { cursor }) });
        const result = row(await get(path, query));
        const items = rows(result.items, 100);
        for (const item of items) {
          if (!validId(item.id) || seen.has(item.id) || cursor !== null && item.id <= cursor) throw invalid();
          seen.add(item.id);
          out.push(item);
        }
        const next = result.nextCursor;
        if (next === null) return out;
        if (!validId(next) || next !== items.at(-1)?.id || cursor !== null && next <= cursor) throw invalid();
        cursor = next;
      }
      throw invalid(); // Never silently truncate rules, assets or facts.
    },
  };
}
export type CloudClient = ReturnType<typeof createCloudClient>;
