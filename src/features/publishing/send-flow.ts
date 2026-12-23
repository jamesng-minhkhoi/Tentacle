"use client";
import { toast } from "@/components/ui";
import type { Draft, Post } from "@/lib/types";
import { formatWhen } from "@/lib/when";
import { sendDraftAction, undoSendAction } from "./actions";
import type { When } from "@/server/posts";

export type SendContext = { zone: string; /** Channel names for a list of ids. */ names: (channelIds: string[]) => string; openDraft: (id: string) => void };

const undoWindow = 10_000;
const storageKey = "tentacle-post-now";
const inDrafts = "Your post is in Drafts.";
const picture = (draft: Draft) => ({ media: draft.media[0], text: draft.caption });

/** Says exactly what Buffer accepted, and never claims more. */
export function announceSent(draft: Draft, posts: Post[], mode: When["mode"], { zone, names, openDraft }: SendContext) {
  const of = (keep: (p: Post) => boolean) => posts.filter(keep);
  const label = (list: Post[]) => names(list.map((p) => p.channelId));
  const failed = of((p) => p.state === "failed");
  const unsure = of((p) => p.state === "sending" && !p.bufferPostId);
  const accepted = of((p) => !failed.includes(p) && !unsure.includes(p));
  const problem = failed.length ? `${label(failed)} didn't go through: ${failed[0].error ?? "Buffer didn't say why."}` : null;
  if (unsure.length) return toast.show(`${label(unsure)}: waiting for Buffer to confirm`, problem ?? "It's in the queue as Sending. Check again in a minute.");
  if (mode === "now") return problem ? toast.error(problem, `Posting to ${label(accepted)}.`) : toast.success("Posting now", label(accepted));
  const dueAt = accepted.flatMap((p) => p.dueAt ?? []);
  toast.undo({
    title: problem ? `Added to queue for ${label(accepted)}` : "Added to queue",
    description: problem ?? (dueAt.length ? `Goes out ${formatWhen(Math.min(...dueAt), Date.now(), zone)}` : undefined),
    post: draft.media.length ? picture(draft) : undefined,
    onUndo: async () => {
      const result = await undoSendAction(draft.id);
      if (result.ok) openDraft(result.data.id);
      else toast.error(result.error);
    },
  });
}

/** Posts still inside their 10 seconds in this window. */
const live = new Set<string>();

function readWaiting(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(storageKey) ?? "{}") as Record<string, number>; } catch { return {}; }
}
function writeWaiting(change: (all: Record<string, number>) => void) {
  const all = readWaiting();
  change(all);
  try { localStorage.setItem(storageKey, JSON.stringify(all)); } catch { /* Only the "Nothing was sent" note depends on this. */ }
}
function settle(id: string) {
  live.delete(id);
  writeWaiting((all) => { delete all[id]; });
}

/** The draft is already saved. Nothing leaves this Mac until the 10 seconds are over. */
export function postNow(draft: Draft, context: SendContext) {
  if (live.has(draft.id)) return;
  const deadline = Date.now() + undoWindow;
  let toastId: string | number = "";
  live.add(draft.id);
  writeWaiting((all) => { all[draft.id] = deadline; });

  const send = async () => {
    if (!live.has(draft.id)) return;
    settle(draft.id);
    try {
      const result = await sendDraftAction(draft.id, { mode: "now" });
      if (result.ok) announceSent(draft, result.data, "now", context);
      else toast.error(result.error, "Check Drafts for your post.");
    } catch {
      toast.error("Couldn't tell if this was sent", "Check the queue before posting it again.");
    }
  };
  const show = (duration: number) => {
    toastId = toast.undo({
      title: "Posting in 10 seconds", description: context.names(draft.channelIds), post: picture(draft), duration,
      onUndo: () => {
        if (!live.has(draft.id)) return toast.error("Too late to undo", "This post already went out.");
        settle(draft.id);
        toast.show("Nothing was sent", inDrafts);
      },
      // Swiping the toast away must not cut the wait short, so it comes back for the time left.
      onExpire: () => {
        const left = deadline - Date.now();
        if (left > 250 && live.has(draft.id)) show(left);
        else void send();
      },
    });
  };
  // The toast's own clock stops while the window is hidden. The post should still go out.
  const whenHidden = () => {
    if (!live.has(draft.id)) return;
    if (!document.hidden) { setTimeout(whenHidden, 1000); return; }
    void send();
    toast.dismiss(toastId);
  };
  show(undoWindow);
  setTimeout(whenHidden, undoWindow);
}

/** After a window was closed during the wait: say that nothing went out. Returns a cleanup. */
export function reportUnsent() {
  const check = () => {
    const missed = Object.entries(readWaiting()).filter(([id, deadline]) => !live.has(id) && deadline < Date.now());
    if (!missed.length) return;
    writeWaiting((all) => { for (const [id] of missed) delete all[id]; });
    toast.show("Nothing was sent", `The window closed first. ${inDrafts}`);
  };
  check();
  const timer = setTimeout(check, undoWindow + 1000);
  return () => clearTimeout(timer);
}
