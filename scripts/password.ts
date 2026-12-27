import { chmodSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { isValidHost, makeAccess, parseAccess, PASSWORD_MAX, PASSWORD_MIN } from "../src/server/access-crypto";

function fail(message: string, code = 1): never {
  process.stderr.write(`${message}\n`);
  process.exit(code);
}

function parseHostArg(argv: string[]): string | null {
  let host: string | null = null;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--host") {
      const next = argv[i + 1];
      if (!next || next.startsWith("-")) fail("Missing value for --host.");
      host = next;
      i += 1;
    } else if (arg.startsWith("--host=")) {
      host = arg.slice("--host=".length);
    } else {
      fail("Usage: bun run password [--host hostname]\nNever pass the password as an argument.");
    }
  }
  return host;
}

function readSavedHost(path: string): string | null {
  try {
    const record = parseAccess(JSON.parse(readFileSync(path, "utf8")));
    return record?.host ?? null;
  } catch {
    return null;
  }
}

function readHidden(prompt: string): Promise<string> {
  return new Promise((resolve) => {
    const { stdin, stdout } = process;
    let value = "";
    let escaping = false;

    const cleanup = () => {
      stdin.off("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
    };

    const handleChar = (ch: string): boolean => {
      if (ch === "\u0003") {
        cleanup();
        stdout.write("\n");
        process.exit(130);
      }
      if (ch === "\r" || ch === "\n") {
        cleanup();
        stdout.write("\n");
        resolve(value);
        return true;
      }
      if (escaping) {
        if (ch >= "@" && ch <= "~") escaping = false;
        return false;
      }
      if (ch === "\u001b") {
        escaping = true;
        return false;
      }
      if (ch === "\u007f" || ch === "\b") {
        value = Array.from(value).slice(0, -1).join("");
        return false;
      }
      if (ch >= " ") value += ch;
      return false;
    };

    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (handleChar(ch)) return;
      }
    };

    stdout.write(prompt);
    stdin.setEncoding("utf8");
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on("data", onData);
  });
}

function readOneLine(): Promise<string> {
  return new Promise((resolve, reject) => {
    const { stdin } = process;
    let buffer = "";
    const finish = () => {
      stdin.off("data", onData);
      stdin.off("end", onEnd);
      stdin.off("error", onError);
      stdin.pause();
      const newline = buffer.indexOf("\n");
      const line = newline === -1 ? buffer : buffer.slice(0, newline);
      resolve(line.replace(/\r$/, ""));
    };
    const onData = (chunk: string) => {
      buffer += chunk;
      if (buffer.includes("\n")) finish();
    };
    const onEnd = () => finish();
    const onError = (error: Error) => reject(error);
    stdin.setEncoding("utf8");
    stdin.resume();
    stdin.on("data", onData);
    stdin.on("end", onEnd);
    stdin.on("error", onError);
  });
}

function writeAccessAtomic(dir: string, target: string, content: string) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const tmp = join(dir, `.access.json.${process.pid}.${Date.now()}.tmp`);
  try {
    writeFileSync(tmp, content, { mode: 0o600 });
    chmodSync(tmp, 0o600);
    renameSync(tmp, target);
  } catch (error) {
    try {
      unlinkSync(tmp);
    } catch {
      // Ignore cleanup failure when reporting the original error.
    }
    throw error;
  }
}

async function readPassword(): Promise<string> {
  if (!process.stdin.isTTY) return readOneLine();
  const first = await readHidden("New password: ");
  const second = await readHidden("Repeat password: ");
  if (first !== second) fail("Passwords did not match. Nothing changed.");
  return first;
}

async function main() {
  const hostArg = parseHostArg(process.argv.slice(2));
  const dir = process.env.TENTACLE_DATA_DIR ?? join(homedir(), "Library", "Application Support", "Tentacle");
  const target = join(dir, "access.json");
  const candidate = hostArg !== null ? hostArg.toLowerCase() : readSavedHost(target);
  if (!candidate) fail("No host set yet. Run: bun run password --host your-host.example");
  if (!isValidHost(candidate)) fail("Host must be a bare lowercase hostname, without https://, port, or path.");

  const password = await readPassword();
  if (password.length < PASSWORD_MIN) fail(`Password must be at least ${PASSWORD_MIN} characters. Nothing changed.`);
  if (password.length > PASSWORD_MAX) fail(`Password must be at most ${PASSWORD_MAX} characters. Nothing changed.`);

  const record = await makeAccess(candidate, password);
  writeAccessAtomic(dir, target, `${JSON.stringify(record, null, 2)}\n`);
  process.stdout.write(`Saved access settings for ${candidate}. Every device was signed out.\n`);
}

await main();
