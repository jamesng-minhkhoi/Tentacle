import { UserError } from "@/server/action";
import { createCloudClient, loadCloudConfig, type CloudClient } from "./cloud-client";
import { assets, findCloudProduct, formats, knowledge, listProducts, places } from "./cloud-read";
import { cloudDrafts, draftOptions } from "./cloud-drafts";
import type { Command, Reply, Values } from "./command";

type CloudRead = (client: CloudClient, name: string | undefined, values: Values) => Promise<Reply>;
export function makeCloudCommands(connect: () => Promise<CloudClient>): Record<string, Command> {
  function command(usage: string, about: string, options: Command["options"], read: CloudRead): Command {
    return {
      usage: "cloud " + usage, about, options,
      async run([name, extra], values) {
        if (extra !== undefined) throw new UserError("Expected one cloud product.");
        return read(await connect(), name, values);
      },
    };
  }
  return {
    "cloud drafts": command("drafts <product> [--id id] [--action create|update|delete|import --file posts.json --title text --caption text --request-key key --apply]", "Read or explicitly save cloud drafts; preview by default, never publish", draftOptions, async (c, n, v) => cloudDrafts(c, await findCloudProduct(c, n), v)),
    "cloud products": command("products", "List authorized cloud products (read-only)", {}, async (client, name) => {
      if (name !== undefined) throw new UserError("Expected no product.");
      const data = await listProducts(client);
      return { data: { products: data }, text: data.map(p => p.slug + "  " + p.name).join("\n") };
    }),
    "cloud knowledge": command("knowledge <product>", "Read saved cloud facts and evidence", {}, async (c, n) => knowledge(c, await findCloudProduct(c, n))),
    "cloud formats": command("formats <product> [--channel threads] [--language vi]", "Read saved cloud formats and writing rules", { channel: { type: "string" }, language: { type: "string" } }, async (c, n, v) => formats(c, await findCloudProduct(c, n), v)),
    "cloud assets": command("assets <product> [--kind k] [--language vi] [--find words] [--download id --out file]", "List assets or download verified media to a new file", { download: { type: "string" }, out: { type: "string" }, kind: { type: "string" }, language: { type: "string" }, find: { type: "string" } }, async (c, n, v) => assets(c, await findCloudProduct(c, n), v)),
    "cloud places": command("places <product> [--find words] [--all]", "Read matching places and product-scoped history", { find: { type: "string" }, all: { type: "boolean" } }, async (c, n, v) => places(c, await findCloudProduct(c, n), v)),
  };
}
export const cloudCommands = makeCloudCommands(async () => createCloudClient(await loadCloudConfig()));
