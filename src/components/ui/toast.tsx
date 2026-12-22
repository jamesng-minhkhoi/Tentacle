"use client";
import { Toaster as Sonner, toast as sonner } from "sonner";
import type { MediaItem } from "@/lib/types";
import { Button } from "./button";
import { PostThumb } from "./post-thumb";

export function Toaster() {
  return (
    <Sonner position="top-center" offset={20} toastOptions={{
      unstyled: true,
      classNames: {
        toast: "t-toast pointer-events-auto flex w-full items-center gap-3 rounded-card bg-canvas px-4 py-3 shadow-[var(--shadow-toast)]",
        title: "type-compact text-primary",
        description: "type-caption text-secondary",
      },
    }} />
  );
}

export type UndoToast = {
  title: string;
  description?: string;
  /** The post this is about, shown as a small picture. */
  post?: { media?: MediaItem; text?: string };
  actionLabel?: string;
  onUndo: () => void;
  /** How long it stays, in ms. "Post now" passes its delay here. */
  duration?: number;
  /** Runs when the toast goes away without Undo. */
  onExpire?: () => void;
};

function undo({ title, description, post, actionLabel = "Undo", onUndo, duration = 8000, onExpire }: UndoToast) {
  let undone = false;
  const finish = () => { if (!undone) onExpire?.(); };
  return sonner.custom((id) => (
    <div role="status" className="t-toast pointer-events-auto flex items-center gap-3 rounded-card bg-canvas py-2 pr-2 pl-2.5 text-primary shadow-[var(--shadow-toast)]">
      {post && <PostThumb size="toast" media={post.media} text={post.text} />}
      <div className="min-w-0 flex-1 pr-3">
        <div className="type-compact">{title}</div>
        {description && <div className="mt-0.5 type-caption text-secondary">{description}</div>}
      </div>
      <Button onClick={() => { undone = true; sonner.dismiss(id); onUndo(); }}>{actionLabel}</Button>
    </div>
  ), {
    // The card above is the whole toast; the frame around it only centers it.
    classNames: { toast: "!pointer-events-none !justify-center !bg-transparent !p-0 !shadow-none" }, duration, onAutoClose: finish, onDismiss: finish,
  });
}

export const toast = {
  show: (title: string, description?: string) => void sonner(title, { description }),
  success: (title: string, description?: string) => void sonner.success(title, { description }),
  error: (title: string, description?: string) => void sonner.error(title, { description }),
  /** Takes away a toast before its time, by the id `undo` returned. */
  dismiss: (id: string | number) => void sonner.dismiss(id),
  /** Every change offers this instead of asking "Are you sure?". */
  undo,
};
