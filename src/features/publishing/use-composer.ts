"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "@/components/ui";
import { withParam } from "@/lib/address";
import { checkPost, type PostMedia } from "@/lib/threads-limits";
import type { Draft, Result } from "@/lib/types";
import { formatWhen } from "@/lib/when";
import { nextFreeSlotAction, retryPostAction, saveDraftAction, sendDraftAction, setDraftRemovedAction, undoSendAction, updatePostAction, uploadMediaAction } from "./actions";
import type { ComposerChannel, ComposerData, ComposerWhen } from "./composer-data";
import { announceSent, postNow, type SendContext } from "./send-flow";

export type ComposerProps = { data: ComposerData; channels: ComposerChannel[]; productId: string; /** Where closing the composer leads. */ backHref: string; /** Where this product's accounts are picked. */ accountsHref: string; zone: string; now: number };
type Fields = { caption: string; media: PostMedia[]; channelIds: string[]; dueAt: number | null };

const largestUpload = 60 * 1024 * 1024;
const files = (media: PostMedia[]) => media.map((m) => m.file).join("|");
const same = (a: Fields, b: Fields) => a.caption === b.caption && files(a.media) === files(b.media) && a.channelIds.join() === b.channelIds.join() && a.dueAt === b.dueAt;
const report = (result: Result<unknown>) => { if (!result.ok) toast.error(result.error); };

function useNextSlot(channelIds: string[]) {
  const [slot, setSlot] = useState<number | null>(null);
  const key = channelIds.join();
  useEffect(() => {
    let current = true;
    nextFreeSlotAction(key ? key.split(",") : []).then((r) => { if (current) setSlot(r.ok ? r.data : null); }, () => undefined);
    return () => { current = false; };
  }, [key]);
  return slot;
}

function findProblems(selected: ComposerChannel[], caption: string, media: PostMedia[]) {
  const found = selected.flatMap((c) => checkPost(c.service, caption, media));
  const of = (field: "caption" | "media") => [...new Set(found.filter((p) => p.field === field).map((p) => p.text))];
  return {
    channels: selected.filter((c) => c.disconnected).map((c) => `${c.label} is disconnected. Reconnect it in Buffer or leave it out.`),
    caption: of("caption"), media: of("media"),
  };
}

export function useComposer({ data, channels, productId, backHref, zone }: ComposerProps) {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const [draftId, setDraftId] = useState(data.mode === "draft" ? data.id : null);
  const [caption, setCaption] = useState(data.caption);
  const [media, setMedia] = useState(data.media);
  const [channelIds, setChannelIds] = useState(data.channelIds);
  const [when, setWhen] = useState<ComposerWhen>(data.when);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const nextSlot = useNextSlot(channelIds);

  const fieldsNow = (): Fields => ({ caption, media, channelIds, dueAt: data.mode === "post" && when.mode === "schedule" ? when.dueAt : null });
  const original: Fields = { caption: data.caption, media: data.media, channelIds: data.channelIds, dueAt: data.mode === "post" && data.when.mode === "schedule" ? data.when.dueAt : null };
  const [saved, setSaved] = useState(original);

  const selected = channels.filter((c) => channelIds.includes(c.id));
  const problems = findProblems(selected, caption, media);
  const hasContent = Boolean(caption.trim()) || media.length > 0;
  const blocked = !hasContent || !selected.length || Object.values(problems).some((p) => p.length) || (when.mode === "schedule" && when.dueAt === null);

  const names = (ids: string[]) => channels.filter((c) => ids.includes(c.id)).map((c) => c.label).join(", ");
  const context: SendContext = { zone, names, openDraft: (id) => router.push(withParam(backHref, "draft", id)) };
  const leave = () => { setOpen(false); router.replace(backHref, { scroll: false }); };

  /** Runs one change at a time. A lost connection must not leave the dialog stuck. */
  const work = async (task: () => Promise<void>) => {
    if (busy || uploading) return;
    setBusy(true);
    try { await task(); } catch { toast.error("Lost contact with Tentacle", "Check the queue and Drafts before trying again."); } finally { setBusy(false); }
  };

  const save = async (id = draftId): Promise<Draft | null> => {
    const result = await saveDraftAction({ id, productId, caption, media, channelIds });
    if (!result.ok) { toast.error(result.error); return null; }
    return result.data;
  };

  const send = () => work(async () => {
    const draft = await save();
    if (!draft) return;
    setDraftId(draft.id);
    setSaved(fieldsNow());
    if (when.mode === "now") { leave(); postNow(draft, context); return; }
    if (when.mode === "schedule" && when.dueAt === null) return;
    const result = await sendDraftAction(draft.id, when.mode === "schedule" ? { mode: "schedule", dueAt: when.dueAt ?? 0 } : { mode: "queue" });
    if (!result.ok) { toast.error(result.error, "Your post is saved in Drafts."); return; }
    leave();
    announceSent(draft, result.data, when.mode, context);
  });

  const updatePost = async () => {
    const id = data.id ?? "";
    const next = fieldsNow();
    const pick = (from: Fields) => ({
      ...(next.caption !== original.caption && { caption: from.caption }), ...(files(next.media) !== files(original.media) && { media: from.media }),
      ...(next.dueAt !== original.dueAt && from.dueAt !== null && { dueAt: from.dueAt }),
    });
    const result = await updatePostAction(id, pick(next));
    if (!result.ok) { toast.error(result.error); return; }
    leave();
    toast.undo({
      title: "Saved", description: next.dueAt ? `Goes out ${formatWhen(next.dueAt, Date.now(), zone)}` : undefined, post: { media: media[0], text: caption },
      onUndo: async () => report(await updatePostAction(id, pick(original))),
    });
  };

  const keepAsDraft = async () => {
    const before = draftId;
    const draft = await save();
    if (!draft) return;
    leave();
    if (data.mode === "post") { toast.show("Your changes are in Drafts", "The queued post stays as it was."); return; }
    toast.undo({
      title: "Saved to Drafts", post: { media: media[0], text: caption },
      onUndo: async () => report(before ? await saveDraftAction({ id: before, productId, ...saved }) : await setDraftRemovedAction(draft.id, true)),
    });
  };

  const close = () => {
    if (busy || uploading) return;
    const changed = !same(fieldsNow(), saved) && (hasContent || draftId !== null);
    if (!changed || (data.mode === "post" && data.state !== "scheduled")) return leave();
    void work(data.mode === "post" && !blocked ? updatePost : keepAsDraft);
  };

  const removeDraft = () => work(async () => {
    if (!draftId) return;
    const result = await setDraftRemovedAction(draftId, true);
    if (!result.ok) { toast.error(result.error); return; }
    leave();
    toast.undo({ title: "Draft deleted", post: { media: media[0], text: caption }, onUndo: async () => report(await setDraftRemovedAction(draftId, false)) });
  });

  const unqueue = () => work(async () => {
    const result = await undoSendAction(data.id ?? "");
    if (!result.ok) { toast.error(result.error); return; }
    leave();
    const draft = result.data;
    if (data.state !== "scheduled") { toast.show("Moved to Drafts", "Nothing more will be sent."); return; }
    toast.undo({
      title: "Removed from the queue", description: "Your post is in Drafts.", post: { media: draft.media[0], text: draft.caption },
      onUndo: async () => report(await sendDraftAction(draft.id, original.dueAt ? { mode: "schedule", dueAt: original.dueAt } : { mode: "queue" })),
    });
  });

  const retry = () => work(async () => {
    if (await retryPosts(data.retryIds)) leave();
  });

  const upload = async (chosen: File[]) => {
    if (busy || uploading) return;
    setUploading(true);
    try {
      for (const file of chosen) {
        if (file.size > largestUpload) { toast.error(`${file.name} is too big`, "Files can be up to 60 MB."); continue; }
        const form = new FormData();
        form.set("file", file);
        const result = await uploadMediaAction(form);
        if (result.ok) setMedia((m) => [...m, result.data]);
        else toast.error(result.error, file.name);
      }
    } catch { toast.error("That file didn't upload", "Try again."); } finally { setUploading(false); }
  };

  return {
    open, close, caption, setCaption, media, setMedia, channelIds, setChannelIds, when, setWhen, nextSlot, selected, problems, blocked, busy, uploading, draftId,
    hasContent, send, savePost: () => work(updatePost), keepAsDraft: () => work(keepAsDraft), removeDraft, unqueue, retry, upload,
  };
}

/** Tries failed channels again one by one and says how each ended. True when none is still failing. */
export async function retryPosts(ids: string[]) {
  let fine = true;
  for (const id of ids) {
    const result = await retryPostAction(id);
    if (!result.ok) { toast.error(result.error); fine = false; continue; }
    const { state, error } = result.data;
    if (state === "failed") { toast.error("Still not going through", error ?? undefined); fine = false; }
    else if (state === "published") toast.success("This post already went out", "Nothing was sent twice.");
    else if (state === "sending") toast.show("Waiting for Buffer to confirm", "Check again in a minute.");
    else toast.success("Back in the queue");
  }
  return fine;
}
