import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const marker = "# Installed by Tentacle. `bun run deploy` replaces it.";
const quote = (value: string) => `'${value.replaceAll("'", "'\\''")}'`;

/** Runs from the deployed copy, so settings files in the folder it is typed in are never loaded. */
export function buildCommand(bunPath: string, currentLink: string): string {
  return [
    "#!/bin/sh", marker, 'TENTACLE_CWD="$PWD"', "export TENTACLE_CWD", `cd ${quote(currentLink)} || exit 1`,
    `exec ${quote(bunPath)} --no-env-file --conditions react-server src/cli/main.ts "$@"`, "",
  ].join("\n");
}

/** Puts `tentacle` on the PATH. Never replaces a command that something else installed. */
export function installCommand(binDir: string, bunPath: string, currentLink: string): string {
  const path = join(binDir, "tentacle");
  if (existsSync(path) && !readFileSync(path, "utf8").includes(marker)) throw new Error(`The app is live, but ${path} belongs to something else, so the command was not installed.`);
  mkdirSync(binDir, { recursive: true });
  const next = `${path}.${process.pid}`;
  writeFileSync(next, buildCommand(bunPath, currentLink), { mode: 0o755 });
  renameSync(next, path);
  return path;
}
