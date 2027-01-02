import { existsSync, mkdirSync, rmSync } from "node:fs";
import { homedir, userInfo } from "node:os";
import { dirname, join } from "node:path";
import { installCommand } from "./deploy/command";
import { seedDependencyCache } from "./deploy/dependency-cache";
import { isServiceLoaded, resolveBinary, restartService, writePlistIfChanged } from "./deploy/launchd";
import { buildPath, buildPlist } from "./deploy/plist";
import { makeReleaseId, pruneReleases, readCurrentTarget, swapSymlinkAtomic, waitForHealth } from "./deploy/releases";

const APP_LABEL = "com.tentacle.app";
const TUNNEL_LABEL = "com.tentacle.tunnel";
const PORT = "4310";
const HEALTH_URL = `http://127.0.0.1:${PORT}/`;

function runCapture(cmd: string[]): string {
  const result = Bun.spawnSync(cmd, { stdout: "pipe", stderr: "pipe" });
  if (result.exitCode !== 0) {
    throw new Error(`${cmd.join(" ")} failed: ${new TextDecoder().decode(result.stderr).trim()}`);
  }
  return new TextDecoder().decode(result.stdout).trim();
}

async function runChecked(cmd: string[], cwd: string) {
  const proc = Bun.spawn(cmd, { cwd, stdout: "inherit", stderr: "inherit" });
  const code = await proc.exited;
  if (code !== 0) throw new Error(`${cmd.join(" ")} exited with ${code}.`);
}

async function unpackHead(releaseDir: string) {
  const archive = Bun.spawn(["git", "archive", "HEAD"], { stdout: "pipe", stderr: "inherit" });
  const untar = Bun.spawn(["tar", "-x", "-C", releaseDir], { stdin: archive.stdout, stdout: "inherit", stderr: "inherit" });
  const [archiveCode, untarCode] = await Promise.all([archive.exited, untar.exited]);
  if (archiveCode !== 0 || untarCode !== 0) throw new Error("Failed to extract git HEAD into release directory.");
}

function buildAppPlist(currentLink: string, logPath: string, nodePath: string, pathEnv: string): string {
  return buildPlist({
    label: APP_LABEL,
    programArguments: [nodePath, join(currentLink, "node_modules", "next", "dist", "bin", "next"), "start", "-H", "127.0.0.1", "-p", PORT],
    workingDirectory: currentLink,
    logPath,
    env: {
      HOME: homedir(),
      USER: process.env.USER ?? userInfo().username,
      NODE_ENV: "production",
      PATH: pathEnv,
    },
  });
}

function buildTunnelPlist(tokenPath: string, logPath: string): string {
  const cloudflared = resolveBinary("cloudflared");
  if (!cloudflared) throw new Error("cloudflared is required because tunnel-token exists, but was not found on PATH.");
  return buildPlist({
    label: TUNNEL_LABEL,
    programArguments: [cloudflared, "tunnel", "--no-autoupdate", "--protocol", "quic", "run", "--token-file", tokenPath],
    logPath,
  });
}

async function main() {
  const uid = process.getuid?.();
  if (uid === undefined) throw new Error("deploy.ts only runs on macOS.");
  const domain = `gui/${uid}`;

  if (runCapture(["git", "status", "--porcelain"]).length > 0) {
    throw new Error("Working tree is not clean. Commit or stash changes before deploying.");
  }

  const nodePath = resolveBinary("node");
  if (!nodePath) throw new Error("node was not found on PATH.");
  const bunPath = resolveBinary("bun") ?? process.execPath;
  const pathEnv = buildPath(["node", "claude", "gh", "git"].map((name) => {
    const found = resolveBinary(name);
    return found ? dirname(found) : "";
  }));

  const home = homedir();
  const root = join(home, "Library", "Application Support", "Tentacle-app");
  const releasesDir = join(root, "releases");
  const currentLink = join(root, "current");
  const logsDir = join(home, "Library", "Logs", "Tentacle");
  const launchAgentsDir = join(home, "Library", "LaunchAgents");
  const tokenPath = join(root, "tunnel-token");
  const shortSha = runCapture(["git", "rev-parse", "--short", "HEAD"]);
  const releaseId = makeReleaseId(shortSha);
  const releaseDir = join(releasesDir, releaseId);

  mkdirSync(root, { recursive: true, mode: 0o700 });
  mkdirSync(releasesDir, { recursive: true, mode: 0o700 });
  mkdirSync(releaseDir, { recursive: true, mode: 0o700 });
  mkdirSync(logsDir, { recursive: true, mode: 0o700 });
  mkdirSync(launchAgentsDir, { recursive: true });

  const previous = readCurrentTarget(currentLink);
  try {
    await unpackHead(releaseDir);
    if (await seedDependencyCache(releasesDir, previous, releaseDir)) {
      process.stdout.write("Seeded dependencies from previous immutable release; verifying frozen lock.\n");
    }
    await runChecked([bunPath, "install", "--frozen-lockfile"], releaseDir);
    await runChecked([bunPath, "run", "build"], releaseDir);
  } catch (error) {
    rmSync(releaseDir, { recursive: true, force: true });
    throw error;
  }

  const appPlistPath = join(launchAgentsDir, `${APP_LABEL}.plist`);
  writePlistIfChanged(appPlistPath, buildAppPlist(currentLink, join(logsDir, "app.log"), nodePath, pathEnv));

  const tunnelEnabled = existsSync(tokenPath);
  const tunnelPlistPath = join(launchAgentsDir, `${TUNNEL_LABEL}.plist`);
  const tunnelChanged = tunnelEnabled
    ? writePlistIfChanged(tunnelPlistPath, buildTunnelPlist(tokenPath, join(logsDir, "tunnel.log")))
    : false;

  swapSymlinkAtomic(currentLink, releaseDir);
  await restartService(domain, APP_LABEL, appPlistPath);

  if (!(await waitForHealth(HEALTH_URL, 30_000))) {
    if (previous) {
      swapSymlinkAtomic(currentLink, previous);
      await restartService(domain, APP_LABEL, appPlistPath);
    }
    throw new Error(`Health check failed at ${HEALTH_URL}. Rolled back${previous ? ` to ${previous}` : ""}.`);
  }

  if (tunnelEnabled && (tunnelChanged || !isServiceLoaded(domain, TUNNEL_LABEL))) {
    await restartService(domain, TUNNEL_LABEL, tunnelPlistPath);
  }

  pruneReleases(releasesDir, 3, releaseDir);
  const commandPath = installCommand(join(home, ".local", "bin"), bunPath, currentLink);
  process.stdout.write(`Deployed ${releaseId}\nCommand: ${commandPath}\n`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${message}\n`);
  process.exit(1);
});
