import "server-only";
import { spawn } from "node:child_process";

const service = "Tentacle";

function security(args: string[], input?: string): Promise<{ code: number; out: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn("/usr/bin/security", args, { stdio: ["pipe", "pipe", "ignore"] });
    let out = "";
    child.stdout.on("data", (chunk: Buffer) => { out += chunk.toString(); });
    child.on("error", reject);
    child.on("close", (code) => resolve({ code: code ?? 1, out }));
    child.stdin.end(input);
  });
}

export async function readSecret(name: string): Promise<string | null> {
  const { code, out } = await security(["find-generic-password", "-s", service, "-a", name, "-w"]);
  return code === 0 ? out.trim() : null;
}

/** Sent over stdin, never as an argument, so the key can't be read from the process list. */
export async function writeSecret(name: string, value: string) {
  if (!/^[\x21-\x7e]+$/.test(value) || /["\\]/.test(value)) throw new Error("Secret has characters that can't be stored");
  await security(["-i"], `add-generic-password -U -s "${service}" -a "${name}" -w "${value}"\n`);
  if ((await readSecret(name)) !== value) throw new Error("Keychain did not store the secret");
}

export const deleteSecret = async (name: string) => void (await security(["delete-generic-password", "-s", service, "-a", name]));
