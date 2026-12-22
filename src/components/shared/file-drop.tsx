"use client";
import { useEffect, useEffectEvent, useId, useState, type ReactNode } from "react";

const isTyping = (target: EventTarget | null) => target instanceof HTMLElement && Boolean(target.closest("input, textarea, [contenteditable=true]"));
const hasFiles = (event: DragEvent) => Boolean(event.dataTransfer?.types.includes("Files"));

/** Files can be dropped anywhere on the window, pasted, or chosen with `open`. Pasted words go to `onText`. */
export function FileDrop({ accept, label, onFiles, onText, children }: {
  accept: string; label: string; onFiles: (files: File[]) => void; onText?: (text: string) => void; children: (open: () => void) => ReactNode;
}) {
  const id = useId();
  const [over, setOver] = useState(false);

  const onDrop = useEffectEvent((event: DragEvent) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    setOver(false);
    const files = [...(event.dataTransfer?.files ?? [])];
    if (files.length) onFiles(files);
  });
  const onPaste = useEffectEvent((event: ClipboardEvent) => {
    if (isTyping(event.target)) return;
    const files = [...(event.clipboardData?.files ?? [])];
    const words = event.clipboardData?.getData("text/plain").trim();
    if (files.length) onFiles(files);
    else if (words) onText?.(words);
  });

  useEffect(() => {
    const show = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      setOver(true);
    };
    const hide = (event: DragEvent) => { if (!event.relatedTarget) setOver(false); };
    const drop = (event: DragEvent) => onDrop(event);
    const paste = (event: ClipboardEvent) => onPaste(event);
    window.addEventListener("dragover", show);
    window.addEventListener("dragleave", hide);
    window.addEventListener("drop", drop);
    window.addEventListener("paste", paste);
    return () => {
      window.removeEventListener("dragover", show);
      window.removeEventListener("dragleave", hide);
      window.removeEventListener("drop", drop);
      window.removeEventListener("paste", paste);
    };
  }, []);

  return (
    <>
      <input id={id} type="file" multiple hidden accept={accept} aria-label={label}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = "";
          if (files.length) onFiles(files);
        }} />
      {children(() => document.getElementById(id)?.click())}
      {over && (
        <div className="pointer-events-none fixed inset-3 z-30 flex items-center justify-center rounded-dialog border-2 border-dashed border-dashed-strong bg-canvas/90 type-subheading text-primary">
          {label}
        </div>
      )}
    </>
  );
}
