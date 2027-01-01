import { isKind } from "@/lib/asset-kinds";
import { UserError } from "@/server/action";
import { hideAssets, importAssets } from "@/server/asset-import";
import { normalizeAssetLanguage } from "@/server/assets";
import { listAssets } from "@/server/db/create";
import { asText, type Command, type Values } from "./command";
import { findProduct } from "./find";

const options = { kind: { type: "string" }, language: { type: "string" } } as const;
function filters(values: Values) {
  const kind = asText(values.kind);
  if (kind !== undefined && !isKind(kind)) throw new UserError("Unknown asset kind.");
  if (values.language === "") throw new UserError("Give a language or none.");
  return { kind, language: normalizeAssetLanguage(asText(values.language)) };
}

export const assetCommands: Record<string, Command> = {
  assets: {
    usage: "assets <product> [--kind k] [--language vi] [--find words]", about: "List saved assets",
    options: { ...options, find: { type: "string" } },
    async run([name, extra], values) {
      if (extra !== undefined) throw new UserError("Expected one product.");
      const product = await findProduct(name);
      const { kind, language } = filters(values);
      const find = asText(values.find)?.toLowerCase() ?? "";
      const assets = (await listAssets(product.id)).filter(a => (!kind || kind === a.kind) && (!language || language === a.language)
        && [a.name, a.text].join(" ").toLowerCase().includes(find));
      return { data: { assets }, text: assets.map(a => `${a.id}  ${a.kind}  ${a.language ?? "?"}  ${a.name}`).join("\n") };
    },
  },
  "assets import": {
    usage: "assets import <product> <file|folder>... [--kind k] [--language en|none] [--dry-run]", about: "Check or import local media",
    options: { ...options, "dry-run": { type: "boolean" } },
    async run([name, ...paths], values) {
      const product = await findProduct(name);
      const choices = filters(values);
      if (choices.kind === "quote" || choices.kind === "moment") throw new UserError("Choose a file kind.");
      const dryRun = values["dry-run"] === true;
      const plan = await importAssets(product.id, paths, choices, dryRun);
      const warnings = !choices.language && plan.items.some(i => i.status === "new") ? ["Language unknown. Use --language none for media without words."] : [];
      return { data: { ...plan, dryRun, warnings }, text: [...(dryRun ? ["Dry run"] : []), ...plan.items.map(i => `${i.status}  ${i.id}  ${i.path}`),
        ...plan.skipped.map(p => `skipped  ${p}`), ...warnings].join("\n") };
    },
  },
  "assets remove": {
    usage: "assets remove <product> <id>... [--undo]", about: "Hide or restore saved files", options: { undo: { type: "boolean" } },
    async run([name, ...wanted], values) {
      const product = await findProduct(name);
      const removed = !values.undo;
      const ids = await hideAssets(product.id, wanted, removed);
      return { data: { ids, removed }, text: `${removed ? "Removed" : "Restored"} ${ids.join(", ")}` };
    },
  },
};
