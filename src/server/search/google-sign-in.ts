import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { Product } from "@/lib/types";
import { getSetting, setSetting } from "../db/products";
import { askJson, reach, SourceError } from "./http";
import { readKey, writeKey } from "./saved";

/** The owner's own sign-in client, made once in Google Cloud. `bucket` is Google Play's report folder, when there is one. */
export type GoogleClient = { client: string; secret: string; bucket: string | null };
/** What is kept after signing in. `refresh` can only be used to read. */
export type GoogleKey = GoogleClient & { refresh: string };
/** Waits in Keychain while the owner is on Google's page. */
type Waiting = GoogleClient & { state?: string; verifier?: string; back?: string; at?: number };
export type SignInNote = { ready: boolean; problem: string | null };

const tokens = "https://oauth2.googleapis.com/token";
const form = "application/x-www-form-urlencoded";
const tenMinutes = 600_000;
const ended = "Google's sign-in has ended. Sign in again.";

export function parseGoogleClient(client: string, secret: string, bucket: string): GoogleClient | null {
  const name = bucket.trim().replace(/^gs:\/\//, "").split("/")[0];
  const found = { client: client.trim(), secret: secret.trim(), bucket: name || null };
  const fine = /^[\w-]{6,200}\.apps\.googleusercontent\.com$/.test(found.client) && /^[\w-]{10,200}$/.test(found.secret) && (!name || /^[a-z0-9][\w.-]{2,220}$/.test(name));
  return fine ? found : null;
}

const scopesFor = ({ bucket }: GoogleClient) => ["webmasters.readonly", ...(bucket ? ["devstorage.read_only"] : [])].map((s) => `https://www.googleapis.com/auth/${s}`);

const noteKey = (productId: string) => `google-sign-in:${productId}`;
export const writeNote = (productId: string, problem: string | null) => setSetting(noteKey(productId), JSON.stringify({ ready: true, problem } satisfies SignInNote));
export async function readNote(productId: string): Promise<SignInNote> {
  const saved = await getSetting(noteKey(productId));
  return saved ? JSON.parse(saved) as SignInNote : { ready: false, problem: null };
}

/** Keeps the client, and returns Google's page to open. The state and the verifier make sure only this sign-in can finish. */
export async function beginSignIn(product: Product, client: GoogleClient | null, port: string): Promise<string> {
  const { client: id, secret, bucket } = client ?? await readKey<GoogleClient>(product, "google-client");
  const waiting = { client: id, secret, bucket, state: `${product.id}.${randomBytes(24).toString("base64url")}`, verifier: randomBytes(48).toString("base64url"), back: `http://127.0.0.1:${port}/google/callback`, at: Date.now() };
  await writeKey(product.id, "google-client", waiting);
  await writeNote(product.id, null);
  const query = new URLSearchParams({
    client_id: id, redirect_uri: waiting.back, response_type: "code", scope: scopesFor(waiting).join(" "), state: waiting.state,
    code_challenge: createHash("sha256").update(waiting.verifier).digest("base64url"), code_challenge_method: "S256", access_type: "offline", prompt: "consent",
  });
  return reach(`https://accounts.google.com/o/oauth2/v2/auth?${query}`);
}

export const productIdIn = (state: string) => state.slice(0, state.lastIndexOf("."));

/** Whether this answer belongs to the sign-in that is waiting. It can be used once. */
export async function takeWaiting(product: Product, state: string): Promise<Required<Waiting> | null> {
  const waiting = await readKey<Waiting>(product, "google-client");
  if (!waiting.state || waiting.state !== state) return null;
  const { client, secret, bucket } = waiting;
  await writeKey(product.id, "google-client", { client, secret, bucket });
  if (Date.now() - (waiting.at ?? 0) > tenMinutes) throw new SourceError("rejected", "That sign-in took too long. Sign in again.");
  return waiting as Required<Waiting>;
}

async function trade(fields: Record<string, string>, problem: string) {
  try {
    return await askJson<{ access_token: string; refresh_token?: string; scope?: string }>("Google", tokens, { body: new URLSearchParams(fields).toString(), type: form });
  } catch (error) {
    if (error instanceof SourceError && error.kind === "unreadable") throw new SourceError("rejected", problem);
    if (error instanceof SourceError && error.kind === "rejected") throw new SourceError("rejected", "Google didn't accept the client ID and secret. Copy both again.");
    throw error;
  }
}

export async function finishSignIn(waiting: Required<Waiting>, code: string): Promise<GoogleKey> {
  const { client, secret, bucket, verifier, back } = waiting;
  const answer = await trade({ grant_type: "authorization_code", code, client_id: client, client_secret: secret, code_verifier: verifier, redirect_uri: back }, "Google didn't finish the sign-in. Sign in again.");
  const given = (answer.scope ?? "").split(" ");
  if (!answer.refresh_token || !scopesFor(waiting).every((s) => given.includes(s))) throw new SourceError("permission", "Tentacle needs every box ticked on Google's page. It only asks to view. Sign in again.");
  return { client, secret, bucket, refresh: answer.refresh_token };
}

export const accessToken = async ({ client, secret, refresh }: GoogleKey) =>
  (await trade({ grant_type: "refresh_token", refresh_token: refresh, client_id: client, client_secret: secret }, ended)).access_token;
