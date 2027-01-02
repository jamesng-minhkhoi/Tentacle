import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { chmod, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createCloudClient, loadCloudConfig, type CloudConfig, type Transport } from "../../../src/cli/cloud-client";
import { makeCloudCommands } from "../../../src/cli/cloud";
import { readCommand } from "../../../src/cli/command";

const checks: string[] = [];
async function pass(name: string, run: () => Promise<void>) {
  await run();
  checks.push(name);
  process.stdout.write("PASS " + name + "\n");
}
const token = "synthetic-opaque-test-token";
const config: CloudConfig = { origin: "https://fixture.invalid", token, expiresAt: Date.now() + 60_000 };
const product = { id: "fixture-a", slug: "pet-fixture", name: "Fixture Pet", site_url: "https://example.invalid", areas: '["mobile"]', languages: '["en","vi"]', language: "vi", knowledge_kind: "app", fits: '["ios"]', created_at: 1 };
const fact = (id: string, text: string, part = "context", extra: Record<string, unknown> = {}) => ({
  id, part, text, evidence: "fixture evidence", channel: null, scope: null, topic: "features", languages: null, hours: null, created_at: 1, ...extra,
});
const bytes = Buffer.from("synthetic media bytes");
const sha = createHash("sha256").update(bytes).digest("hex");
const rawAsset = (id: string, kind: string, extra: Record<string, unknown> = {}) => ({
  id, kind, name: "Fixture " + id, mime: null, width: null, height: null, text: null, source: "fixture quote provenance",
  used_count: 0, created_at: 1, topic: null, language: null, version_of: null, media_available: 0, media_sha256: null, media_size: null, ...extra,
});
const place = (id: string, fit: string, extra: Record<string, unknown> = {}) => ({
  id, name: "Fixture " + id, url: "https://example.invalid/" + id, submit_url: null, region: "global", kind: "subreddit", cost: "free", barrier: "none",
  fits: JSON.stringify([fit]), audience: "Synthetic", requirements: null, rules: "Read rules", best_format: null, priority: 1,
  verified: "fixture", checked: null, added: 1, state: null, link: null, posted_at: null, result: null, use_text: null, ...extra,
});
const datasets: Record<string, Array<Record<string, unknown>>> = {
  knowledge: [
    ...Array.from({ length: 205 }, (_, i) => fact("fact" + String(i).padStart(3, "0"), "Synthetic fact " + i)),
    fact("rule-vi", "Viết đúng sự thật", "rule", { channel: "threads", languages: '["vi"]' }),
    fact("rule-en", "English only unrelated rule", "rule", { channel: "threads", languages: '["en"]' }),
    fact("claim", "Không hứa quá", "never"),
    fact("custom", "Custom topic fact", "context", { topic: "custom-topic" }),
  ],
  topics: [{ id: "custom-topic", name: "Custom topic" }],
  assets: [
    rawAsset("quote", "quote", { text: "Actual fixture quote", topic: "quotes" }),
    rawAsset("shot", "screenshot", { name: "Fixture screenshot", mime: "image/png", width: 1, height: 1, language: "vi", media_available: 1, media_sha256: sha, media_size: bytes.length }),
  ],
  formats: [{
    id: "fmt", name: "Fixture format", type: "question", channel: "threads", example: "Original", why: "Fixture", has_image: 1, source: "fixture",
    created_at: 0, parts: '[{"id":"first","place":"Part 1","label":"Opening","hint":"Say it","example":"Original"}]',
    edited: 1, languages: '["vi"]', examples: '{"vi":{"first":"Ví dụ thật"}}',
  }],
  places: [place("ios", "ios"), place("game", "game"), place("used", "game", { state: "posted", posted_at: 12, link: "https://example.invalid/posted", use_text: "Our draft" })],
};
const requests: URL[] = [];
const transport: Transport = async request => {
  assert.equal(request.headers.get("authorization"), "Bearer " + token);
  assert.equal(request.redirect, "error");
  assert.equal(request.method, "GET");
  const url = new URL(request.url);
  assert.equal(url.origin, config.origin);
  requests.push(url);
  if (url.pathname === "/v1/products") return Response.json([product]);
  if (url.pathname === "/v1/products/fixture-a/assets/shot") return new Response(bytes, { headers: { "content-type": "image/png", "content-length": String(bytes.length) } });
  const resource = url.pathname.split("/").at(-1) ?? "";
  const sorted = (datasets[resource] ?? []).slice().sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const cursor = url.searchParams.get("cursor");
  const remaining = sorted.filter(r => cursor === null || String(r.id) > cursor);
  const items = remaining.slice(0, 100);
  return Response.json({ items, nextCursor: remaining.length > 100 ? items.at(-1)?.id : null });
};
const client = createCloudClient(config, transport);
const commands = makeCloudCommands(async () => client);
const run = (name: string, args: string[]) => {
  const cmd = commands[name];
  const { words, values } = readCommand(cmd, args);
  return cmd.run(words, values);
};
const dir = await mkdtemp(join(tmpdir(), "tentacle-cloud-cli-fixture-"));
try {
  await pass("Explicit cloud product list, slug lookup and no local fallback", async () => {
    const result = await run("cloud products", []);
    assert.deepEqual((result.data as { products: { id: string }[] }).products.map(p => p.id), ["fixture-a"]);
    await assert.rejects(() => run("cloud knowledge", ["unknown"]), /not found or ambiguous/);
    assert.ok(requests.every(u => u.pathname.startsWith("/v1/products")));
  });
  await pass("Paginated source knowledge topics and quote evidence", async () => {
    const { data } = await run("cloud knowledge", ["pet-fixture"]);
    const t = (data as { topics: { topic: string; lines: { text: string; evidence: string }[] }[] }).topics;
    assert.equal(t.find(v => v.topic === "features")?.lines.length, 205);
    assert.equal(t.find(v => v.topic === "custom-topic")?.lines[0].text, "Custom topic fact");
    assert.equal(t.find(v => v.topic === "quotes")?.lines[0].evidence, "fixture quote provenance");
    assert.ok(requests.filter(u => u.pathname.endsWith("/knowledge")).length >= 3);
  });
  await pass("Actual format composer and language-filtered memory prompt", async () => {
    const result = await run("cloud formats", ["pet-fixture", "--channel", "threads", "--language", "vi"]);
    const data = result.data as { language: string; formats: { example: string }[]; writing: string };
    assert.equal(data.language, "vi");assert.equal(data.formats[0].example, "Ví dụ thật");
    assert.ok(data.writing.includes("Viết đúng sự thật"));assert.ok(data.writing.includes("Không hứa quá"));
    assert.ok(data.writing.includes("Actual fixture quote"));assert.ok(!data.writing.includes("English only unrelated rule"));
  });
  await pass("Asset filter and private path; media download verified bytes and no overwrite", async () => {
    const r = await run("cloud assets", ["pet-fixture", "--kind", "screenshot", "--language", "vi"]);
    const a = (r.data as { assets: { id: string; file: null; mediaPath: string }[] }).assets[0];
    assert.equal(a.file, null);assert.equal(a.mediaPath, "/v1/products/fixture-a/assets/shot");
    const out = join(dir, "verified.png");
    await run("cloud assets", ["pet-fixture", "--download", "shot", "--out", out]);
    assert.deepEqual(await readFile(out), bytes);
    await assert.rejects(() => run("cloud assets", ["pet-fixture", "--download", "shot", "--out", out]), /never overwritten/);
    await assert.rejects(() => client.download("fixture-a", "shot", { sha256: "a".repeat(64), size: bytes.length, mime: "image/png" }), /invalid/);
  });
  await pass("Places fitting and already used history, no cross-product query", async () => {
    const r = await run("cloud places", ["pet-fixture", "--all"]);
    const p = (r.data as { places: { id: string; use: { text: string } | null }[] }).places;
    assert.deepEqual(p.map(v => v.id).sort(), ["ios", "used"]);
    assert.equal(p.find(v => v.id === "used")?.use?.text, "Our draft");
  });
  await pass("Owner-origin-bound protected handoff rejects unsafe and expired files", async () => {
    const file = join(dir, "credential.json");
    await writeFile(file, JSON.stringify(config), { mode: 0o600 });
    const env = { TENTACLE_CLOUD_CREDENTIAL_FILE: file, TENTACLE_CLOUD_ORIGIN: config.origin };
    assert.equal((await loadCloudConfig(env)).origin, config.origin);
    await assert.rejects(() => loadCloudConfig({ ...env, TENTACLE_CLOUD_ORIGIN: "https://other.invalid" }), /not configured/);
    await chmod(file, 0o644);
    await assert.rejects(() => loadCloudConfig(env), /not configured/);
    await chmod(file, 0o600);
    const alias = join(dir, "alias.json");await symlink(file, alias);
    await assert.rejects(() => loadCloudConfig({ ...env, TENTACLE_CLOUD_CREDENTIAL_FILE: alias }), /not configured/);
    await writeFile(file, JSON.stringify({ ...config, expiresAt: 0 }));
    await assert.rejects(() => loadCloudConfig(env), /not configured/);
    await assert.rejects(() => loadCloudConfig({}), /not configured/);
  });
  await pass("Transport denial, redirect and malformed cursor fail closed without secret output", async () => {
    const refused = createCloudClient(config, async () => new Response(token, { status: 401 }));
    await assert.rejects(() => refused.products(), (e: Error) => /authorization refused/.test(e.message) && !e.message.includes(token));
    const throwing = createCloudClient(config, async () => { throw Error(token); });
    await assert.rejects(() => throwing.products(), (e: Error) => !e.message.includes(token));
    const redirect = createCloudClient(config, async () => Response.redirect("https://other.invalid"));
    await assert.rejects(() => redirect.products(), /Cloud request failed/);
    const loop = createCloudClient(config, async () => Response.json({ items: [{ id: "same" }], nextCursor: "same" }));
    await assert.rejects(() => loop.all("fixture-a", "knowledge"), /invalid/);
    const duplicate = createCloudClient(config, async () => Response.json([{ id: "a" }, { id: "a" }]));
    await assert.rejects(() => duplicate.products(), /invalid/);
  });
  await pass("Actual CLI entrypoint refuses unconfigured cloud without touching local deployed guard", async () => {
    const child = Bun.spawn([process.execPath, "--conditions", "react-server", "src/cli/main.ts", "cloud", "products", "--json"], { env: { PATH: process.env.PATH ?? "/usr/bin:/bin", HOME: dir }, stdout: "pipe", stderr: "pipe" });
    const output = await new Response(child.stdout).text();
    assert.equal(await child.exited, 1);
    const result = JSON.parse(output);
    assert.equal(result.ok, false);assert.match(result.error, /Cloud access is not configured/);
  });
  process.stdout.write(JSON.stringify({ status: "PASS", checks: checks.length }) + "\n");
} finally {
  await rm(dir, { recursive: true, force: true });
}
