import "server-only";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { UserError } from "../action";

/** Writes text. Today that is Claude Code on this Mac; another writer only has to match this shape. */
export interface TextAgent {
  ask<T>(request: { prompt: string; schema: object }): Promise<T>;
  askWithImage<T>(request: { prompt: string; schema: object; image: { bytes: Buffer; mime: string }; model?: string }): Promise<T>;
}

const timeoutMs = 180_000;
type Reply = { is_error?: boolean; result?: string; structured_output?: unknown };

/** API keys are removed so it can only ever use the subscription login, never paid API billing. */
function subscriptionEnv() {
  const env = { ...process.env };
  for (const name of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_BASE_URL", "CLAUDE_CODE_USE_BEDROCK", "CLAUDE_CODE_USE_VERTEX"]) delete env[name];
  return env;
}

export function explainFailure(message: string): string {
  if (/log ?in|login|authenticat|oauth/i.test(message)) return "Claude is signed out. Open Terminal, run claude, sign in, then try again. Nothing you made is lost.";
  if (/limit/i.test(message)) return "You reached your Claude limit. Try again when it resets. You can still write and queue posts by hand.";
  return "Claude couldn't write this. Try again.";
}

const plainReply = ["--output-format", "json"];
/** Claude Code takes a picture only as a stream, and then answers as a stream too: one JSON object a line, the result last. */
const streamed = ["--input-format", "stream-json", "--output-format", "stream-json", "--verbose"];

function runClaude(input: string, schema: object, io = plainReply, model?: string): Promise<string> {
  const args = ["-p", "--safe-mode", "--tools", "", "--strict-mcp-config", "--no-session-persistence", ...io,
    "--model", model ?? process.env.TENTACLE_MODEL ?? "sonnet", "--json-schema", JSON.stringify(schema)];
  return new Promise((resolve, reject) => {
    const child = spawn(/*turbopackIgnore: true*/ process.env.TENTACLE_CLAUDE_BIN ?? "claude", args, { cwd: tmpdir(), env: subscriptionEnv(), timeout: timeoutMs, stdio: ["pipe", "pipe", "pipe"] });
    let out = "";
    let err = "";
    child.stdout.on("data", (c: Buffer) => { out += c.toString(); });
    child.stderr.on("data", (c: Buffer) => { err += c.toString(); });
    child.on("error", () => reject(new UserError("Claude Code isn't installed on this Mac, so Tentacle can't write for you yet.")));
    child.on("close", (code, signal) => {
      if (signal) reject(new UserError("Claude took too long. Try again."));
      else if (out.trim()) resolve(out);
      else reject(new UserError(explainFailure(err || `exit ${code}`)));
    });
    child.stdin.end(input);
  });
}

function parseReply<T>(out: string): T {
  let reply: Reply;
  try { reply = JSON.parse(out) as Reply; } catch { throw new UserError(explainFailure(out)); }
  if (reply.is_error || !reply.structured_output) throw new UserError(explainFailure(reply.result ?? ""));
  return reply.structured_output as T;
}

const resultLine = (out: string) => out.trim().split("\n").findLast((line) => line.includes('"type":"result"')) ?? "";

export const claude: TextAgent = {
  async ask<T>({ prompt, schema }: { prompt: string; schema: object }) {
    return parseReply<T>(await runClaude(prompt, schema));
  },
  async askWithImage<T>({ prompt, schema, image, model }: { prompt: string; schema: object; image: { bytes: Buffer; mime: string }; model?: string }) {
    const payload = JSON.stringify({
      type: "user",
      message: {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: image.mime, data: image.bytes.toString("base64") } },
          { type: "text", text: prompt },
        ],
      },
    }) + "\n";
    return parseReply<T>(resultLine(await runClaude(payload, schema, streamed, model)));
  },
};
