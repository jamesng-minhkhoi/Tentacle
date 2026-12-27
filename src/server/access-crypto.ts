import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

export const SESSION_COOKIE = "__Host-tentacle";
export const SESSION_DAYS = 30;
export const SESSION_MS = SESSION_DAYS * 24 * 60 * 60 * 1000;
export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 200;

const SCRYPT_N = 2 ** 17;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;
const SCRYPT_MAXMEM = 256 * 1024 * 1024;
const SALT_BYTES = 16;
const SESSION_KEY_BYTES = 32;
const NONCE_BYTES = 16;
const SIG_BYTES = 32;

const BASE64URL_RE = /^[A-Za-z0-9_-]+$/;
const EXPIRY_RE = /^[1-9]\d{0,15}$/;
const HOSTNAME_RE =
  /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59}[a-z0-9])$/;

export type AccessRecord = {
  host: string;
  salt: string;
  hash: string;
  sessionKey: string;
};

function decodeBase64Url(value: unknown, expectedBytes: number): Buffer | null {
  if (typeof value !== "string" || !BASE64URL_RE.test(value)) return null;
  const decoded = Buffer.from(value, "base64url");
  if (decoded.length !== expectedBytes) return null;
  if (decoded.toString("base64url") !== value) return null;
  return decoded;
}

/** True only for a bare lowercase public hostname (no scheme, port, path, or IP). */
export function isValidHost(value: unknown): value is string {
  return typeof value === "string" && HOSTNAME_RE.test(value);
}

/** Validates a parsed access.json value; returns null if any field is missing or malformed. */
export function parseAccess(raw: unknown): AccessRecord | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const data = raw as Record<string, unknown>;
  if (!isValidHost(data.host)) return null;
  if (!decodeBase64Url(data.salt, SALT_BYTES)) return null;
  if (!decodeBase64Url(data.hash, SCRYPT_KEYLEN)) return null;
  if (!decodeBase64Url(data.sessionKey, SESSION_KEY_BYTES)) return null;
  return {
    host: data.host,
    salt: data.salt as string,
    hash: data.hash as string,
    sessionKey: data.sessionKey as string,
  };
}

function scryptHash(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      salt,
      SCRYPT_KEYLEN,
      { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P, maxmem: SCRYPT_MAXMEM },
      (error, derivedKey) => {
        if (error) reject(error);
        else resolve(derivedKey);
      },
    );
  });
}

/** Builds a new access record with a fresh salt and sessionKey, signing out all devices. */
export async function makeAccess(host: string, password: string): Promise<AccessRecord> {
  if (!isValidHost(host)) throw new Error("Host must be a bare lowercase hostname.");
  if (typeof password !== "string" || password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    throw new Error(`Password must be ${PASSWORD_MIN} to ${PASSWORD_MAX} characters.`);
  }
  const salt = randomBytes(SALT_BYTES);
  const hash = await scryptHash(password, salt);
  const sessionKey = randomBytes(SESSION_KEY_BYTES);
  return {
    host,
    salt: salt.toString("base64url"),
    hash: hash.toString("base64url"),
    sessionKey: sessionKey.toString("base64url"),
  };
}

/** Constant-time password check against an access record. */
export async function verifyPassword(access: AccessRecord, password: string): Promise<boolean> {
  if (typeof password !== "string" || password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    return false;
  }
  const salt = decodeBase64Url(access.salt, SALT_BYTES);
  const expected = decodeBase64Url(access.hash, SCRYPT_KEYLEN);
  if (!salt || !expected) return false;
  const actual = await scryptHash(password, salt);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function signPayload(key: Buffer, payload: string): Buffer {
  return createHmac("sha256", key).update(payload, "utf8").digest();
}

/** Creates a signed 30-day session token: `<expiresAtMs>.<nonce>.<hmac>`. */
export function makeSession(access: AccessRecord, now = Date.now()): string {
  const key = decodeBase64Url(access.sessionKey, SESSION_KEY_BYTES);
  if (!key) throw new Error("Invalid session key.");
  const expiresAt = Math.floor(now) + SESSION_MS;
  const nonce = randomBytes(NONCE_BYTES).toString("base64url");
  const payload = `${expiresAt}.${nonce}`;
  const sig = signPayload(key, payload).toString("base64url");
  return `${payload}.${sig}`;
}

function parseExpiry(raw: string, now: number): number | null {
  if (!EXPIRY_RE.test(raw)) return null;
  const expiresAt = Number(raw);
  if (!Number.isSafeInteger(expiresAt)) return null;
  if (expiresAt <= now || expiresAt > now + SESSION_MS) return null;
  return expiresAt;
}

/** Verifies a session cookie strictly in constant time; never throws. */
export function isSession(access: AccessRecord, value: string | null | undefined, now = Date.now()): boolean {
  try {
    if (typeof value !== "string" || value.length === 0 || value.length > 256) return false;
    const parts = value.split(".");
    if (parts.length !== 3) return false;
    const [expiresStr, nonce, sigStr] = parts;
    if (parseExpiry(expiresStr, now) === null) return false;
    if (!decodeBase64Url(nonce, NONCE_BYTES)) return false;
    const sig = decodeBase64Url(sigStr, SIG_BYTES);
    const key = decodeBase64Url(access.sessionKey, SESSION_KEY_BYTES);
    if (!sig || !key) return false;
    const expected = signPayload(key, `${expiresStr}.${nonce}`);
    return sig.length === expected.length && timingSafeEqual(sig, expected);
  } catch {
    return false;
  }
}
