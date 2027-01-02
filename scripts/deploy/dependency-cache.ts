import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync, readlinkSync, rmSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";
import { RELEASE_ID_RE } from "./releases";

function inside(root: string, path: string): boolean {
  const rel = relative(root, path);
  return rel !== ".." && !rel.startsWith("../") && !isAbsolute(rel);
}

function equalFile(a: string, b: string): boolean {
  return lstatSync(a).isFile() && lstatSync(b).isFile() && readFileSync(a).equals(readFileSync(b));
}

function containedTree(root: string, dir: string): boolean {
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, item.name);
    if (item.isSymbolicLink()) {
      const target = readlinkSync(path);
      if (isAbsolute(target) || !inside(root, resolve(dirname(path), target)) ||
        !inside(root, realpathSync(path))) return false;
    } else if (item.isDirectory()) {
      if (!containedTree(root, path)) return false;
    } else if (!item.isFile()) return false;
  }
  return true;
}

/** A trusted prior release must agree with the exact committed package and lock bytes. */
function directVersionsValid(release: string): boolean {
  const pkg = JSON.parse(readFileSync(join(release, "package.json"), "utf8")) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  const lock = Bun.JSONC.parse(readFileSync(join(release, "bun.lock"), "utf8")) as {
    packages: Record<string, unknown[]>;
  };
  for (const name of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })) {
    const path = join(release, "node_modules", name, "package.json");
    const installed = JSON.parse(readFileSync(path, "utf8")) as { name: string; version: string };
    if (installed.name !== name || lock.packages[name]?.[0] !== `${name}@${installed.version}`) return false;
  }
  return true;
}

function siblingReleases(root: string, source: string, destination: string): boolean {
  return source !== destination && dirname(source) === root && dirname(destination) === root &&
    RELEASE_ID_RE.test(basename(source)) && RELEASE_ID_RE.test(basename(destination));
}

export function eligibleDependencyCache(releasesDir: string, previous: string | null, next: string): string | null {
  if (!previous) return null;
  try {
    const root = realpathSync(releasesDir);
    if (!lstatSync(previous).isDirectory() || !lstatSync(next).isDirectory()) return null;
    const source = realpathSync(previous);
    const destination = realpathSync(next);
    if (!siblingReleases(root, source, destination)) return null;
    if (!equalFile(join(source, "package.json"), join(destination, "package.json")) ||
      !equalFile(join(source, "bun.lock"), join(destination, "bun.lock"))) return null;
    const dependencies = join(source, "node_modules");
    if (!lstatSync(dependencies).isDirectory() || existsSync(join(destination, "node_modules")) ||
      !containedTree(dependencies, dependencies) || !directVersionsValid(source)) return null;
    return dependencies;
  } catch {
    return null;
  }
}

/** Seed only the isolated destination. Frozen install and build still run, validating the lock. */
export async function seedDependencyCache(releasesDir: string, previous: string | null, next: string): Promise<boolean> {
  const source = eligibleDependencyCache(releasesDir, previous, next);
  if (!source) return false;
  const dest = join(next, "node_modules");
  try {
    // macOS clonefile preserves isolation (copy-on-write), -P preserves relative links.
    const result = Bun.spawn(["/bin/cp", "-cRP", source, dest], { stdout: "ignore", stderr: "inherit" });
    if (await result.exited === 0 && directVersionsValid(next) && containedTree(realpathSync(dest), realpathSync(dest))) return true;
  } catch {
    // A cache miss is not a deployment failure: use standard frozen installation.
  }
  rmSync(dest, { recursive: true, force: true });
  return false;
}
