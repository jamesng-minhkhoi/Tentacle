import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { Product } from "@/lib/types";
import { getSetting, setSetting } from "../db/products";
import { askJson, reach, SourceError } from "./http";
import { readKey, writeKey } from "./saved";

/** The owner's own sign-in client, made once in Google Cloud and shared by every product. */
export type GoogleClient = { client: string; secret: string };
/** What a product keeps after signing in. `bucket` is Google Play's report folder, when there is one. `refresh` can only be used to read. */
export type GoogleKey = GoogleClient & { bucket: string | null; refresh: string };
/** Waits in Keychain while the owner is on Google's page. */
type Waiting = GoogleClient & { bucket: string | null; state: string; verifier: string; back: string; at: number };

const tokens = "https://oauth2.googleapis.com/token";
const form = "application/x-www-form-urlencoded";
const tenMinutes = 600_000;
const ended = "Google's sign-in has ended. Sign in again.";

export function parseGoogleClient(client: string, secret: string): GoogleClient | null {
  const found = { client: client.trim(), secret: secret.trim() };
  return /^[\w-]{6,200}\.apps\.googleusercontent\.com$/.test(found.client) && /^[\w-]{10,200}$/.test(found.secret) ? found : null;
}

/** "gs://pubsite_prod_1/stats" gives the bucket's name. Undefined when it can't be one. */
export function parseBucket(value: string): string | undefined {
  const name = value.trim().replace(/^gs:\/\//, "").split("/")[0];
  return /^[a-z0-9][\w.-]{2,220}$/.test(name) ? name : undefined;
}

const shared = "shared";
const clientSaved = "google-client";
export async function keepClient(client: GoogleClient) {
  await writeKey(shared, "google-client", client);
  await setSetting(clientSaved, "saved");
}
/** Whether a client was added. Its values never leave Keychain. */
export const hasClient = async () => await getSetting(clientSaved) !== null;

const bucketKey = (productId: string) => `google-play-bucket:${productId}`;
export const readBucket = async (productId: string) => await getSetting(bucketKey(productId)) || null;
export const keepBucket = (productId: string, bucket: string) => setSetting(bucketKey(productId), bucket);

const scopesFor = ({ bucket }: { bucket: string | null }) => ["webmasters.readonly", ...(bucket ? ["devstorage.read_only"] : [])].map((s) => `https://www.googleapis.com/auth/${s}`);

const noteKey = (productId: string) => `google-sign-in:${productId}`;
export const writeNote = (productId: string, problem: string | null) => setSetting(noteKey(productId), JSON.stringify({ problem }));
/** What went wrong with the last sign-in, if anything did. */
export async function readNote(productId: string): Promise<string | null> {
  const saved = await getSetting(noteKey(productId));
  return saved ? (JSON.parse(saved) as { problem: string | null }).problem : null;
}

/** Returns Google's page to open. The state and the verifier make sure only this sign-in can finish. */
export async function beginSignIn(product: Product, port: string): Promise<string> {
  const { client: id, secret } = await readKey<GoogleClient>(shared, "google-client");
  const bucket = await readBucket(product.id);
  const waiting: Waiting = { client: id, secret, bucket, state: `${product.id}.${randomBytes(24).toString("base64url")}`, verifier: randomBytes(48).toString("base64url"), back: `http://127.0.0.1:${port}/google/callback`, at: Date.now() };
  await writeKey(product.id, "google-waiting", waiting);
  await writeNote(product.id, null);
  const query = new URLSearchParams({
    client_id: id, redirect_uri: waiting.back, response_type: "code", scope: scopesFor(waiting).join(" "), state: waiting.state,
    code_challenge: createHash("sha256").update(waiting.verifier).digest("base64url"), code_challenge_method: "S256", access_type: "offline", prompt: "consent",
  });
  return reach(`https://accounts.google.com/o/oauth2/v2/auth?${query}`);
}

export const productIdIn = (state: string) => state.slice(0, state.lastIndexOf("."));

/** Whether this answer belongs to the sign-in that is waiting. It can be used once. */
export async function takeWaiting(product: Product, state: string): Promise<Waiting | null> {
  const waiting = await readKey<Partial<Waiting>>(product.id, "google-waiting");
  if (!waiting.state || waiting.state !== state) return null;
  await writeKey(product.id, "google-waiting", {});
  if (Date.now() - (waiting.at ?? 0) > tenMinutes) throw new SourceError("rejected", "That sign-in took too long. Sign in again.");
  return waiting as Waiting;
}

async function trade(fields: Record<string, string>, problem: string) {
  try {
    return await askJson<{ access_token: string; refresh_token?: string; scope?: string }>("Google", tokens, { body: new URLSearchParams(fields).toString(), type: form });
  } catch (error) {
    if (error instanceof SourceError && error.kind === "unreadable") throw new SourceError("rejected", problem);
    if (error instanceof SourceError && error.kind === "rejected") throw new SourceError("rejected", "Google didn't accept the client ID and secret. Add both again in Settings.");
    throw error;
  }
}

export async function finishSignIn(waiting: Waiting, code: string): Promise<GoogleKey> {
  const { client, secret, bucket, verifier, back } = waiting;
  const answer = await trade({ grant_type: "authorization_code", code, client_id: client, client_secret: secret, code_verifier: verifier, redirect_uri: back }, "Google didn't finish the sign-in. Sign in again.");
  const given = (answer.scope ?? "").split(" ");
  if (!answer.refresh_token || !scopesFor(waiting).every((s) => given.includes(s))) throw new SourceError("permission", "Tentacle needs every box ticked on Google's page. It only asks to view. Sign in again.");
  return { client, secret, bucket, refresh: answer.refresh_token };
}

export const accessToken = async ({ client, secret, refresh }: GoogleKey) =>
  (await trade({ grant_type: "refresh_token", refresh_token: refresh, client_id: client, client_secret: secret }, ended)).access_token;
