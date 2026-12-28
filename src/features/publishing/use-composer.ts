"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "@/components/ui";
import { withParam } from "@/lib/address";
import { assetGroup, mediaFromAsset, noWordsLanguage, pickAssetVersion, swapMediaForLanguage, type MissingMedia } from "@/lib/asset-versions";
import { languageName } from "@/lib/languages";
import type { Asset, Draft, Result } from "@/lib/types";
import { formatWhen } from "@/lib/when";
import { addLanguagePictureAction, readTimesAction, saveDraftAction, sendDraftAction, setDraftRemovedAction, undoLanguagePictureAction, undoSendAction, updatePostAction, uploadMediaAction } from "./actions";
import type { ComposerChannel, ComposerData, ComposerWhen, EditorPart } from "./composer-data";
import { checkAll } from "./post-checks";
import { retryPosts } from "./retry";
import { announceSent, postNow, type SendContext } from "./send-flow";
import { plain, useParts } from "./use-parts";
import type { Times } from "@/server/posts";

export type ComposerProps = {
  data: ComposerData; channels: ComposerChannel[]; productId: string;
  productLanguages: string[]; productName: string; assets: Asset[];
  /** The product's website, for "Add your link". */ link: string | null;
  /** Where closing the composer leads. */ backHref: string;
  /** Where this product's accounts are picked. */ accountsHref: string;
  zone: string; now: number;
};
type Fields = { parts: EditorPart[]; channelIds: string[]; joined: string[]; language: string; dueAt: number | null };

const largestUpload = 60 * 1024 * 1024;
const words = (parts: EditorPart[]) => JSON.stringify(parts.map((p) => [p.text, p.media.map((m) => m.file)]));
const same = (a: Fields, b: Fields) => words(a.parts) === words(b.parts) && a.channelIds.join() === b.channelIds.join() && a.joined.join() === b.joined.join() && a.language === b.language && a.dueAt === b.dueAt;
const report = (result: Result<unknown>) => { if (!result.ok) toast.error(result.error); };

/** Free and taken times on the chosen channels. Null until they are known. */
function useTimes(channelIds: string[], except: string | null, language: string, formatName: string | null) {
  const [times, setTimes] = useState<Times | null>(null);
  const key = channelIds.join();
  useEffect(() => {
    let current = true;
    readTimesAction(key ? key.split(",") : [], except, { language, formatName }).then((r) => { if (current) setTimes(r.ok ? r.data : null); }, () => undefined);
    return () => { current = false; };
  }, [key, except, language, formatName]);
  return times;
}

const toPostMedia = (item: { file: string; mime: string; width: number; height: number; alt?: string }, fallback = 0) => ({ ...item, bytes: fallback });

function mediaStatus(parts: EditorPart[], assets: Asset[], language: string) {
  const allMedia = parts.flatMap((p) => p.media);
  const missing: MissingMedia[] = [];
  let pickedExact = false;
  for (const item of allMedia) {
    const picked = pickAssetVersion(assets, item.file, language);
    if (!picked) continue;
    if (!picked.matched) missing.push({ assetId: picked.asset.id, rootId: picked.root.id, name: picked.root.name, file: item.file, usingLanguage: picked.asset.language ?? null });
    else if (picked.exact && assetGroup(assets, picked.root.id).length > 1) pickedExact = true;
  }
  return { missing, pickedExact };
}

export function useComposer({ data, channels, productId, productLanguages, assets: initialAssets, backHref, zone }: ComposerProps) {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const [draftId, setDraftId] = useState(data.mode === "draft" ? data.id : null);
  const post = useParts(data.parts);
  const [channelIds, setChannelIds] = useState(data.channelIds);
  const [joined, setJoined] = useState(data.joined);
  const [language, setLanguage] = useState(data.language);
  const [knownLanguages, setKnownLanguages] = useState(productLanguages);
  const [assets, setAssets] = useState(initialAssets);
  const [when, setWhen] = useState<ComposerWhen>(data.when);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const times = useTimes(channelIds, data.mode === "post" ? data.id : null, language, data.formatName);

  const parts = plain(post.parts);
  const cover = { media: parts[0].media[0], text: parts[0].text };
  const { missing, pickedExact } = mediaStatus(parts, assets, language);
  const fieldsNow = (): Fields => ({ parts, channelIds, joined, language, dueAt: data.mode === "post" && when.mode === "schedule" ? when.dueAt : null });
  const original: Fields = { parts: data.parts, channelIds: data.channelIds, joined: data.joined, language: data.language, dueAt: data.mode === "post" && data.when.mode === "schedule" ? data.when.dueAt : null };
  const [saved, setSaved] = useState(original);

  const selected = channels.filter((c) => channelIds.includes(c.id));
  const checks = checkAll({ parts, selected, joined, when, times });
  const { hasContent } = checks;

  const names = (ids: string[]) => channels.filter((c) => ids.includes(c.id)).map((c) => c.label).join(", ");
  const context: SendContext = { zone, names, openDraft: (id) => router.push(withParam(backHref, "draft", id)) };
  const leave = () => { setOpen(false); router.replace(backHref, { scroll: false }); };

  /** Runs one change at a time. A lost connection must not leave the dialog stuck. */
  const work = async (task: () => Promise<void>) => {
    if (busy || uploading) return;
    setBusy(true);
    try { await task(); } catch { toast.error("Lost contact with Tentacle", "Check the queue and Drafts before trying again."); } finally { setBusy(false); }
  };

  const changeLanguage = (next: string) => {
    setLanguage(next);
    if (!knownLanguages.includes(next)) setKnownLanguages((list) => [...list, next]);
    post.replaceAllMedia((media) => {
      const sizes = new Map(media.map((m) => [m.file, m.bytes]));
      const swapped = swapMediaForLanguage(media, assets, next).media;
      return swapped.map((m) => toPostMedia(m, sizes.get(m.file) ?? 0));
    });
  };

  const addMissingVersion = async (item: MissingMedia, file: File) => {
    if (file.size > largestUpload) return toast.error(`${file.name} is too big`, "Files can be up to 60 MB.");
    setUploading(true);
    const form = new FormData();
    form.set("file", file);
    const result = await addLanguagePictureAction(item.rootId, form, language).catch(() => null);
    setUploading(false);
    if (!result?.ok) return toast.error(`Couldn’t add ${languageName(language)} version`, result?.error);
    const added = result.data.asset;
    setAssets((all) => [...all, added]);
    post.replaceAllMedia((media) => media.map((m) => (m.file === item.file ? toPostMedia(mediaFromAsset(added), file.size) : m)));
    toast.undo({
      title: `Added ${languageName(language)} version`,
      onUndo: async () => {
        const undo = await undoLanguagePictureAction(added.id, result.data.replacedId, result.data.previousRootId).catch(() => null);
        if (!undo?.ok) return toast.error("Couldn’t undo that", undo?.error);
        setAssets((all) => all.filter((a) => a.id !== added.id));
        const fallback = assets.find((a) => a.file === item.file);
        if (fallback) post.replaceAllMedia((media) => media.map((m) => (m.file === added.file ? toPostMedia(mediaFromAsset(fallback)) : m)));
      },
    });
  };

  const useNoWordsVersion = (item: MissingMedia) => {
    const groupMatch = assetGroup(assets, item.rootId).find((a) => a.language === noWordsLanguage && a.file);
    const fallback = groupMatch ?? assets.find((a) => a.language === noWordsLanguage && a.file);
    if (!fallback) return toast.show("No wordless picture yet", "Add one in Assets and mark it as No words.");
    post.replaceAllMedia((media) => media.map((m) => (m.file === item.file ? toPostMedia(mediaFromAsset(fallback)) : m)));
  };

  const save = async (id = draftId): Promise<Draft | null> => {
    const result = await saveDraftAction({ id, productId, parts, channelIds, joined, language, formatName: data.formatName, hook: data.hook });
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
      ...(words(next.parts) !== words(original.parts) && { parts: from.parts }),
      ...(next.dueAt !== original.dueAt && from.dueAt !== null && { dueAt: from.dueAt }),
    });
    const result = await updatePostAction(id, pick(next));
    if (!result.ok) { toast.error(result.error); return; }
    leave();
    toast.undo({
      title: "Saved", description: next.dueAt ? `Goes out ${formatWhen(next.dueAt, Date.now(), zone)}` : undefined, post: cover,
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
      title: "Saved to Drafts", post: cover,
      onUndo: async () => report(before ? await saveDraftAction({ id: before, productId, ...saved }) : await setDraftRemovedAction(draft.id, true)),
    });
  };

  const close = () => {
    if (busy || uploading) return;
    const changed = !same(fieldsNow(), saved) && (hasContent || draftId !== null);
    if (!changed || (data.mode === "post" && data.state !== "scheduled")) return leave();
    void work(data.mode === "post" && checks.ready ? updatePost : keepAsDraft);
  };

  const removeDraft = () => work(async () => {
    if (!draftId) return;
    const result = await setDraftRemovedAction(draftId, true);
    if (!result.ok) { toast.error(result.error); return; }
    leave();
    toast.undo({ title: "Draft deleted", post: cover, onUndo: async () => report(await setDraftRemovedAction(draftId, false)) });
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

  const retry = () => work(async () => { if (await retryPosts(data.retryIds)) leave(); });

  const upload = async (chosen: File[]) => {
    if (busy || uploading) return;
    const key = post.current;
    setUploading(true);
    try {
      for (const file of chosen) {
        if (file.size > largestUpload) { toast.error(`${file.name} is too big`, "Files can be up to 60 MB."); continue; }
        const form = new FormData();
        form.set("file", file);
        const result = await uploadMediaAction(form);
        if (result.ok) post.addMedia(key, result.data);
        else toast.error(result.error, file.name);
      }
    } catch { toast.error("That file didn’t upload", "Try again."); } finally { setUploading(false); }
  };

  const turn = (id: string, on: boolean) => setChannelIds((all) => channels.map((c) => c.id).filter((x) => (x === id ? on : all.includes(x))));
  return {
    open, close, post, joined, join: (id: string) => setJoined((all) => [...all, id]), channelIds, turn, when, setWhen, times, selected, checks, busy, uploading, draftId,
    language, knownLanguages, changeLanguage, missing, pickedExact, addMissingVersion, useNoWordsVersion,
    send, savePost: () => work(updatePost), removeDraft, unqueue, retry, upload,
  };
}
export type ComposerState = ReturnType<typeof useComposer>;
