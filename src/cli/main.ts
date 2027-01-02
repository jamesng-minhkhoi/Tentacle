import { realpathSync } from "node:fs";
import { homedir } from "node:os";
import { join, sep } from "node:path";
import { isUserError, UserError } from "@/server/action";
import { InputError } from "@/server/read-input";
import { assetCommands } from "./assets";
import { autopilotCommands } from "./autopilot";
import { batchCommands } from "./batch";
import { change } from "./change";
import { cloudCommands } from "./cloud";
import { readCommand, type Command } from "./command";
import { imports } from "./import";
import { look } from "./look";
import { placeCommands } from "./places";
import { researchCommands } from "./research";

const commands: Record<string, Command> = { ...cloudCommands, ...researchCommands, ...autopilotCommands, ...imports, ...assetCommands, ...look, ...change, ...placeCommands, ...batchCommands };

const help = () => [
  "tentacle: run Tentacle from the command line.", "",
  ...Object.values(commands).map((c) => `  ${c.usage}\n      ${c.about}`), "",
  "Add --json to any command for data instead of words.",
].join("\n");

/** Unfinished code in the working folder must never touch the real data, so only the deployed copy may. */
function assertDeployed() {
  if (process.env.TENTACLE_DATA_DIR) return;
  const releases = join(homedir(), "Library", "Application Support", "Tentacle-app", "releases");
  let real = releases;
  try { real = realpathSync(releases); } catch { /* Never deployed: the check below refuses. */ }
  if (!import.meta.dirname.startsWith(real + sep)) throw new UserError("Use the installed tentacle command. To try this copy, set TENTACLE_DATA_DIR to a test folder.");
}

async function answer(args: string[]) {
  const words = args.filter((a) => a !== "--json");
  if (!words.length || ["help", "--help", "-h"].includes(words[0]) || words.includes("--help")) return { data: { commands: Object.values(commands).map(({ usage, about }) => ({ usage, about })) }, text: help() };
  const name = [words.slice(0, 2).join(" "), words[0]].find((n) => Object.hasOwn(commands, n));
  if (!name) throw new UserError(`There is no command called “${words[0]}”. See them all with: tentacle help`);
  // Explicit cloud commands do not access local DB or local deployment state.
  if (!Object.hasOwn(cloudCommands, name)) assertDeployed();
  const { values, words: rest } = readCommand(commands[name], words.slice(name.split(" ").length));
  return commands[name].run(rest, values);
}

const args = process.argv.slice(2);
const asJson = args.includes("--json");
try {
  const { data, text } = await answer(args);
  process.stdout.write(`${asJson ? JSON.stringify({ ok: true, data }, null, 2) : text}\n`);
} catch (error) {
  process.exitCode = 1;
  if (!isUserError(error)) console.error(error);
  const message = isUserError(error) ? error.message : "Something went wrong. Check the queue before trying again.";
  const issues = error instanceof InputError ? error.issues : undefined;
  if (asJson) process.stdout.write(`${JSON.stringify({ ok: false, error: message, code: issues?.[0].code ?? "command", issues }, null, 2)}\n`);
  else process.stderr.write(`${message}\n`);
}
