/** Future consultation-only adapter contract. No provider binaries, credentials, or network calls. */
export type Provider = "claude" | "codex";
type Purpose = "research" | "planning" | "design" | "consult" | "review";
type Block = "untrusted" | "billing" | "reauth" | "quota" | "offline" | "not-allowed" | "needs-review";
type AttemptError = "quota" | "offline" | "reauth" | "billing" | "failed";
type Result = { body: string } | { error: AttemptError };
type Lease = { id: string; worker: string; fence: number };
type Request = { id: string; provider: Provider; purpose: Purpose; dry: true; prompt: string };

/**
 * These fields must come from a trusted local, owner-authorized, integrity-checked
 * attestation and probe. A job payload or CLI flag must never be allowed to set them.
 * Real attestation collection and verification is deliberately not implemented here.
 */
export type Evidence = {
  trusted: boolean;
  ownerVerified: boolean;
  invocationApproved: boolean;
  provider: Provider;
  allowedUntil: number;
  automationEntitled: boolean;
  duetFreeExhausted: boolean;
  noOverage: boolean;
  noFallback: boolean;
  isolatedTools: boolean;
  approvedAccount: string;
  approvedFingerprint: string;
  actualFingerprint: string;
  actualAccount: string | null;
  route: "subscription" | "api" | "gateway" | "unknown";
  auth: "ready" | "expired" | "unknown";
  quota: "available" | "exhausted" | "unknown";
  network: "ready" | "offline" | "unknown";
  checkedAt: number;
  environmentNames: readonly string[];
};

const allowed = {
  claude: new Set<Purpose>(["research", "planning", "design"]),
  codex: new Set<Purpose>(["consult", "review"]),
};
const maxAgeMs = 5 * 60_000;
const maxPromptBytes = 64 * 1024;
const maxOutputBytes = 64 * 1024;

function hasRoutingOverride(names: readonly string[]) {
  // Presence, not value. Block rather than silently switching auth providers.
  return names.some(name => /^(ANTHROPIC_|CLAUDE_|OPENAI_|CODEX_|AWS_|AZURE_|GOOGLE_|GCP_|GEMINI_|HTTP_PROXY$|HTTPS_PROXY$|ALL_PROXY$|NO_PROXY$|NODE_OPTIONS$|LD_PRELOAD$|DYLD_)/i.test(name));
}

function validRequest(request: Request) {
  return Object.hasOwn(allowed, request.provider) && allowed[request.provider].has(request.purpose)
    && request.dry === true && /^[A-Za-z0-9_-]{1,100}$/.test(request.id)
    && typeof request.prompt === "string" && request.prompt.length > 0
    && Buffer.byteLength(request.prompt) <= maxPromptBytes;
}

function recent(e: Evidence, now: number) {
  return Number.isFinite(now) && Number.isFinite(e.checkedAt) && e.checkedAt <= now
    && now-e.checkedAt <= maxAgeMs && Number.isFinite(e.allowedUntil) && e.allowedUntil > now;
}

function sameInstallation(e: Evidence) {
  return /^[a-f0-9]{64}$/.test(e.approvedFingerprint)
    && e.approvedFingerprint === e.actualFingerprint && !!e.approvedAccount
    && e.approvedAccount === e.actualAccount;
}

function ownershipGate(request: Request, e: Evidence, now: number): Block | null {
  if (e.trusted !== true || e.ownerVerified !== true || e.invocationApproved !== true) return "untrusted";
  if (e.provider !== request.provider || !recent(e, now) || !sameInstallation(e)) return "needs-review";
  if (request.provider === "claude" && e.duetFreeExhausted !== true) return "not-allowed";
  return null;
}

function billingGate(e: Evidence): Block | null {
  if (e.automationEntitled !== true || e.noOverage !== true || e.noFallback !== true) return "billing";
  if (e.isolatedTools !== true) return "needs-review";
  if (!Array.isArray(e.environmentNames) || hasRoutingOverride(e.environmentNames)) return "billing";
  return null;
}

function accountGate(e: Evidence): Block | "ready" {
  if (e.network !== "ready") return "offline";
  if (e.route === "unknown") return "needs-review";
  if (e.route !== "subscription") return "billing";
  if (e.auth !== "ready") return "reauth";
  if (e.quota === "exhausted") return "quota";
  if (e.quota !== "available") return "needs-review";
  return "ready";
}

export function consultationPreflight(request: Request, e: Evidence, now = Date.now()): Block | "ready" {
  if (!validRequest(request)) return "not-allowed";
  return ownershipGate(request,e,now) ?? billingGate(e) ?? accountGate(e);
}

/** Only static, local owner-approved values go into the future process.
 * No spread of process.env, raw status output, API keys, proxy/routing, or job-provided path.
 * Validate paths/ownership before constructing these fields at the launcher boundary.
 */
type LocalPaths = { home: string; scratch: string; path: string };
export function consultationEnvironment(paths: LocalPaths): Record<string,string> {
  return { HOME:paths.home, TMPDIR:paths.scratch, PATH:paths.path, LANG:"en_US.UTF-8", TERM:"dumb" };
}

type ProviderReply = { state: "ok"; body: string }
  | { state: AttemptError | "ambiguous" };
type Invocation = { provider: Provider; purpose: Purpose; prompt: string; timeoutMs: number; signal: AbortSignal };
type Dependencies = {
  evidence: () => Promise<Evidence>;
  claim: (id: string, worker: string) => Promise<Lease | null>;
  renew: (lease: Lease) => Promise<unknown | null>;
  finish: (lease: Lease, result: Result) => Promise<unknown | null>;
  /** Must enforce the bound/abort and wait for child or transport shutdown before settling.
   * A reply is inert text only, never tool instructions. Unknown outcome is not auto-retried.
   */
  execute: (invocation: Invocation) => Promise<ProviderReply>;
  now?: () => number;
};
type RunStatus = { state: "waiting"; reason: Block; calls: 0 }
  | { state:"stale"; calls:0|1 }
  | { state:"recorded"; calls:0|1; reason:AttemptError|null }
  | { state:"unknown"; calls:0|1 };

async function checked(request: Request, deps: Dependencies) {
  try {
    return consultationPreflight(request, await deps.evidence(), deps.now?.() ?? Date.now());
  } catch { return "needs-review" as const; }
}

const blockError = (block: Block): AttemptError =>
  block === "offline" || block === "reauth" || block === "quota" ? block : "billing";

function output(reply: ProviderReply): Result {
  if (!reply || typeof reply !== "object") return {error:"failed"};
  if (reply.state !== "ok") {
    const validError = new Set(["quota","offline","reauth","billing","failed"]);
    return { error:validError.has(reply.state) ? reply.state as AttemptError : "failed" };
  }
  if (typeof reply.body !== "string" || !reply.body.trim() || Buffer.byteLength(reply.body)>maxOutputBytes)
    return { error:"failed" };
  return { body:reply.body };
}

async function record(deps: Dependencies, lease: Lease, result: Result, calls: 0|1): Promise<RunStatus> {
  try {
    const saved = await deps.finish(lease,result);
    return saved ? { state:"recorded",calls,reason:"error" in result ? result.error : null } : {state:"stale",calls};
  } catch { return { state:"unknown",calls }; }
}

/** Real scheduler must call this only from an already verified local recipe.
 * Known unavailable provider: do not claim, spend attempts, launch, or reroute.
 * Existing runs.ts supplies fenced claim/renew/finish; keep all runs dry.
 */
export async function consultOnce(request: Request, worker: string, deps: Dependencies,
  heartbeatMs = 60_000): Promise<RunStatus> {
  const initial = await checked(request,deps);
  if (initial !== "ready") return {state:"waiting", reason:initial,calls:0};
  let lease: Lease | null;
  try { lease = await deps.claim(request.id,worker); }
  catch {return {state:"unknown",calls:0};}
  if (!lease) return {state:"stale",calls:0};
  const before = await checked(request,deps);
  if (before !== "ready") return record(deps,lease,{error:blockError(before)},0);
  const abort = new AbortController();
  let lost = false;
  let renewing: Promise<void> | null = null;
  const heartbeat = setInterval(() => {
    if (renewing || lost) return;
    renewing = Promise.resolve().then(() => deps.renew(lease)).then(row => {if (!row) lost = true;},() => {lost = true;})
      .finally(() => {renewing = null; if(lost) abort.abort();});
  },heartbeatMs);
  let reply: ProviderReply;
  try {reply = await deps.execute({provider:request.provider,purpose:request.purpose,prompt:request.prompt,
    timeoutMs:180_000,signal:abort.signal});}
  catch {reply = {state:"ambiguous"};}
  finally {clearInterval(heartbeat); await renewing;}
  if(lost) return {state:"stale",calls:1};
  // Ambiguous provider outcome records as failed with no automatic fallback/retry.
  // Existing runs.ts only accepts AttemptError; richer cause needs later schema/report contract.
  return record(deps,lease,output(reply),1);
}
