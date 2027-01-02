import { UserError } from "@/server/action";
import { importResearch } from "@/server/db/research";
import { researchManifest } from "@/server/research-manifest";
import { asText, type Command } from "./command";
import { findProduct } from "./find";

const researchImport: Command = {
  usage: "research import <product> --file research.json [--apply]",
  about: "Preview or save evidence-backed Facebook content formats and language-specific rules (never post)",
  options: { file: { type: "string" }, apply: { type:"boolean" } },
  async run([name,extra],values) {
    const file=asText(values.file);
    if (!file || extra) throw new UserError("Use research import <product> --file research.json [--apply].");
    const product=await findProduct(name);
    const plan=await researchManifest(file,product.id);
    const apply=values.apply===true;
    const records=await importResearch(plan,apply);
    return {data:{preview:!apply,records},text:(apply?"Saved research only. Nothing published.":"Preview only. Nothing saved.")+"\n"+records.map(r=>r.status+" "+r.table+" "+r.id).join("\n")};
  },
};
export const researchCommands={"research import":researchImport};
