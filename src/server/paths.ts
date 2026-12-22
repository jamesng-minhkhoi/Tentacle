import "server-only";
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/** Everything personal lives here, outside the public repo. */
export function dataDir() {
  const dir = process.env.TENTACLE_DATA_DIR ?? join(homedir(), "Library", "Application Support", "Tentacle");
  mkdirSync(join(dir, "media"), { recursive: true, mode: 0o700 });
  return dir;
}

export const mediaDir = () => join(dataDir(), "media");
