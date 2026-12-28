import { parseArgs, type ParseArgsConfig } from "node:util";
import { UserError } from "@/server/action";

export type Values = Record<string, string | boolean | string[] | undefined>;
/** What a command gives back: data for `--json`, and the same thing in words. */
export type Reply = { data: unknown; text: string };
export type Command = {
  usage: string; about: string; options?: ParseArgsConfig["options"];
  run(words: string[], values: Values): Promise<Reply>;
};

export const asText = (value: Values[string]) => (typeof value === "string" ? value : undefined);
export const asList = (value: Values[string]) => (Array.isArray(value) ? value : []);

/** Reads what comes after the command's name. An unknown option is an error, never ignored. */
export function readCommand(command: Command, args: string[]) {
  try {
    const { values, positionals } = parseArgs({ args, options: { ...command.options, json: { type: "boolean" } }, allowPositionals: true, strict: true });
    return { values: values as Values, words: positionals };
  } catch (error) {
    throw new UserError(`${(error as Error).message.split(". ")[0]}.\nUse it like this: tentacle ${command.usage}`);
  }
}

export function need(value: string | undefined, what: string, command: Pick<Command, "usage">): string {
  if (!value?.trim()) throw new UserError(`Add ${what}.\nUse it like this: tentacle ${command.usage}`);
  return value;
}
