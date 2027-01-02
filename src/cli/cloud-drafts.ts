import { languageCode } from "@/lib/languages";
import { UserError } from "@/server/action";
import { asText, type Command, type Values } from "./command";
import type { CloudClient, Row } from "./cloud-client";
import { importCloudDrafts } from "./cloud-import";
import type { CloudProduct } from "./cloud-rows";

export const draftOptions: Command["options"] = {
  file: { type: "string" }, id: { type: "string" }, action: { type: "string" }, title: { type: "string" }, caption: { type: "string" },
  format: { type: "string" }, language: { type: "string" }, hook: { type: "string" },
  "request-key": { type: "string" }, apply: { type: "boolean" },
};
const validId = (id: string | undefined): id is string => !!id && /^[a-zA-Z0-9_:-]{1,100}$/.test(id);
const inputError = () => new UserError("Use an exact draft ID and action create, update or delete; apply requires a stable --request-key.");
const show = (d: Row) => [d.id, d.title, d.caption].join("\n");
const writeKeys = ["title", "caption", "format", "language", "hook", "request-key", "apply", "file"];

async function payload(client: CloudClient, p: CloudProduct, values: Values): Promise<Row> {
  const title = asText(values.title), caption = asText(values.caption);
  if (!title?.trim() || title.length > 150 || caption === undefined || caption.length > 10000) throw new UserError("Provide a title (1–150 characters) and caption (up to 10,000 characters).");
  const body: Row = { title, caption };
  const language = asText(values.language);
  if (language !== undefined) {
    const code = languageCode(language);
    if (!code) throw new UserError("Invalid language code.");
    body.language = code;
  }
  const format = asText(values.format);
  if (format !== undefined) {
    const matches = (await client.all(p.id, "formats")).filter(f => f.id === format || f.name === format);
    if (matches.length !== 1 || typeof matches[0].name !== "string" || matches[0].name.length > 80) throw new UserError("Choose an exact saved cloud format ID or name.");
    body.formatName = matches[0].name;
  }
  const hook = asText(values.hook);
  if (hook !== undefined) {
    if (!hook.trim() || hook.length > 240) throw new UserError("Hook must be 1–240 characters.");
    body.hook = hook;
  }
  return body;
}

async function readDrafts(client: CloudClient, p: CloudProduct, values: Values) {
  const id = asText(values.id);
    if (writeKeys.some(k => values[k] !== undefined)) throw inputError();
    if (id !== undefined) {
      if (!validId(id)) throw inputError();
      const draft = await client.draft(p.id, id);
      return { data: { draft }, text: show(draft) };
    }
    const drafts = await client.all(p.id, "drafts");
    return { data: { drafts }, text: drafts.map(show).join("\n\n") || "No cloud drafts." };
}
export async function cloudDrafts(client: CloudClient, p: CloudProduct, values: Values) {
  const id = asText(values.id), action = asText(values.action), key = asText(values["request-key"]);
  if (action === undefined) return readDrafts(client, p, values);
  if (action === "import") return importCloudDrafts(client, p, values);
  return writeDraft(client, p, values, action, id, key);
}
async function writeDraft(client: CloudClient, p: CloudProduct, values: Values, action: string, id: string | undefined, key: string | undefined) {
  if (values.file !== undefined) throw inputError();
  if (!validId(id) || !["create", "update", "delete"].includes(action)) throw inputError();
  if (key !== undefined && !validId(key)) throw inputError();
  if (action === "delete" && ["title", "caption", "format", "language", "hook"].some(k => values[k] !== undefined)) throw inputError();
  const body = action === "delete" ? undefined : await payload(client, p, values);
  const method = action === "create" ? "POST" : action === "update" ? "PATCH" : "DELETE";
  if (values.apply !== true) {
    const before = action === "create" ? undefined : await client.draft(p.id, id);
    const data = { preview: true, product: p.id, id, action, before, body };
    return { data, text: "Preview only. Nothing saved or published.\n" + JSON.stringify(data, null, 2) };
  }
  if (!validId(key)) throw inputError();
  const data = await client.writeDraft(p.id, id, method, key, body);
  return { data: { preview: false, draft: data }, text: "Cloud draft " + action + " confirmed. Nothing published.\n" + show(data) };
}
