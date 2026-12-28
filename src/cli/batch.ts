import type { Batch } from "@/server/db/batches";
import { findBatch, prepareBatch, readResults, sendBatch, undoBatch } from "@/server/batches";
import type { ItemResult } from "@/server/batches";
import { getConnection } from "@/server/connections";
import { need, type Command } from "./command";
import { findDraftId, findProduct, readClock } from "./find";
import { batchText, count, lines } from "./show";

async function reply(batch: Batch) {
  const results = await readResults(batch);
  return { data: view(batch, results), text: batchText(batch, results) };
}

const view = (batch: Batch, results: ItemResult[]) => ({
  id: batch.id, sent: batch.sentAt !== null, replacedBy: batch.replacedBy, createdAt: new Date(batch.createdAt).toISOString(),
  posts: batch.items.map((i) => ({
    draftId: i.draftId, at: new Date(i.dueAt).toISOString(), channels: i.channels.map((c) => c.label), parts: i.parts,
    language: i.language ?? null, format: i.formatName ?? null, hook: i.hook ?? null, warnings: i.warnings ?? [],
    outcome: results.find((r) => r.draftId === i.draftId) ?? null,
  })),
});

const prepare: Command = {
  usage: "batch prepare <product> <draft id>[@2027-01-31T18:30] ...", about: "Make a list of exact posts and times to approve. Nothing is sent",
  async run([name, ...rest]) {
    const product = await findProduct(name);
    need(rest[0], "at least one draft", prepare);
    const picks = await Promise.all(rest.map(async (value) => {
      const [id, time] = value.split("@");
      return { draftId: await findDraftId(product.id, id), dueAt: time === undefined ? null : readClock(time) };
    }));
    const batch = await prepareBatch(product, picks);
    const { state, error } = await getConnection();
    const warning = state === "connected" ? null : `Buffer isn't answering, so these times may be out of date. ${error ?? ""}`.trim();
    return { data: { ...view(batch, []), warning }, text: lines(batchText(batch, []), "", warning, `Nothing was sent. After the owner says yes to these exact posts: tentacle batch send ${batch.id}`) };
  },
};

const show: Command = {
  usage: "batch show <list id>", about: "Show a list again, and what happened to it",
  async run([id]) {
    return reply(await findBatch(need(id, "the list's ID", show)));
  },
};

const send: Command = {
  usage: "batch send <list id>", about: "Send an approved list to Buffer, once. Refuses if anything on it changed",
  async run([id]) {
    const batch = await sendBatch(need(id, "the list's ID", send));
    const { data, text } = await reply(batch);
    const inBuffer = data.posts.filter((p) => p.outcome?.state === "in-buffer").length;
    const summary = `${inBuffer} of ${count(data.posts.length, "post")} confirmed by Buffer.${inBuffer < data.posts.length ? " The rest are explained below." : ""}`;
    return { data: { ...data, confirmed: inBuffer }, text: lines(summary, `Take them back before they go out: tentacle batch undo ${batch.id}`, "", text) };
  },
};

const undo: Command = {
  usage: "batch undo <list id>", about: "Take back posts that haven't gone out yet. They return to Drafts",
  async run([id]) {
    const posts = await undoBatch(need(id, "the list's ID", undo));
    return { data: { posts }, text: posts.map((p) => `${p.title}: ${p.undone ? "back in Drafts" : p.reason}`).join("\n") };
  },
};

export const batchCommands = { "batch prepare": prepare, "batch show": show, "batch send": send, "batch undo": undo };
