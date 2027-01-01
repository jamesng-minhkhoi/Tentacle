import { UserError } from "@/server/action";
import { listProductChannels } from "@/server/db/products";
import { channelRules, importDrafts } from "@/server/draft-import";
import { asText, need, type Command } from "./command";
import { findProduct } from "./find";

const drafts: Command = {
  usage: "drafts import <product> --file <posts.json|-> [--dry-run]", about: "Check or save a version 1 draft list",
  options: { file: { type: "string" }, "dry-run": { type: "boolean" } },
  async run([name, extra], values) {
    if (extra !== undefined) throw new UserError("Expected one product.");
    const product = await findProduct(name);
    const data = await importDrafts(product.id, need(asText(values.file), "a file", drafts), values["dry-run"] === true);
    return { data, text: [...(data.dryRun ? ["Dry run"] : []), ...data.posts.map(p => `${p.key}  ${p.status}  ${p.id}`), ...data.warnings].join("\n") };
  },
};

export const imports: Record<string, Command> = {
  "drafts import": drafts,
  channels: {
    usage: "channels <product>", about: "Show local account status and channel limits",
    async run([name, extra]) {
      if (extra !== undefined) throw new UserError("Expected one product.");
      const channels = (await listProductChannels((await findProduct(name)).id)).map(channelRules);
      return { data: { channels }, text: channels.map(c => JSON.stringify(c, null, 2)).join("\n") };
    },
  },
};
