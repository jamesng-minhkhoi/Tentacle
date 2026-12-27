import { readFileSync, writeFileSync } from "node:fs";

export function resolveBinary(name: string): string | null {
  return Bun.which(name) ?? null;
}

export function isServiceLoaded(domain: string, label: string): boolean {
  const result = Bun.spawnSync(["launchctl", "print", `${domain}/${label}`], {
    stdout: "ignore",
    stderr: "ignore",
  });
  return result.exitCode === 0;
}

export function bootoutService(domain: string, label: string) {
  Bun.spawnSync(["launchctl", "bootout", `${domain}/${label}`], {
    stdout: "ignore",
    stderr: "ignore",
  });
}

export async function bootstrapWithRetry(domain: string, plistPath: string, attempts = 5) {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const result = Bun.spawnSync(["launchctl", "bootstrap", domain, plistPath], {
      stdout: "ignore",
      stderr: "pipe",
    });
    if (result.exitCode === 0) return;
    if (attempt === attempts) {
      const reason = new TextDecoder().decode(result.stderr).trim();
      throw new Error(`launchctl bootstrap failed for ${plistPath}: ${reason || `exit ${result.exitCode}`}`);
    }
    await Bun.sleep(500 * attempt);
  }
}

export async function restartService(domain: string, label: string, plistPath: string) {
  bootoutService(domain, label);
  await bootstrapWithRetry(domain, plistPath);
}

/** Writes the plist only when its contents differ; returns true if written. */
export function writePlistIfChanged(plistPath: string, content: string): boolean {
  try {
    if (readFileSync(plistPath, "utf8") === content) return false;
  } catch {
    // File does not exist yet.
  }
  writeFileSync(plistPath, content, { mode: 0o644 });
  return true;
}
