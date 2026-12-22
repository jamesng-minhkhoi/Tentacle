"use client";
import { Icon } from "@/components/ui";
import { FileDrop } from "./file-drop";

const tile = "h-[146px] w-[82px] shrink-0 rounded-[10px]";

/** The dashed box in "Add posts you love": one picture on the left, the post's words on the right. */
export function LovedPostBox({ text, maxLength, picture, disabled, onText, onPicture }: {
  text: string; maxLength: number; /** A local preview address. */ picture: string | null; disabled?: boolean;
  onText: (text: string) => void; onPicture: (file: File | null) => void;
}) {
  return (
    <FileDrop accept="image/png,image/jpeg,image/webp" label="Drop the screenshot here" onFiles={(files) => { if (!disabled) onPicture(files[0]); }} onText={(words) => { if (!disabled) onText(words.slice(0, maxLength)); }}>
      {(open) => (
        <div className="flex items-stretch gap-3 rounded-lg border-[1.5px] border-dashed border-dashed-strong p-4.5">
          {picture ? (
            <div className="relative self-start">
              {/* A preview of a file that is still only in the browser. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={picture} alt="" className={`${tile} object-cover`} />
              <button type="button" aria-label="Remove picture" disabled={disabled} onClick={() => onPicture(null)}
                className="focus-ring absolute top-1 right-1 flex size-6 items-center justify-center rounded-full bg-canvas text-primary shadow-[var(--shadow-hairline)]">
                <Icon name="close" size="sm" />
              </button>
            </div>
          ) : (
            <button type="button" disabled={disabled} onClick={open}
              className={`focus-ring flex flex-col items-center justify-center gap-1.5 bg-surface px-1 text-center type-caption text-secondary transition-colors duration-(--duration-quick) ease-(--ease-smooth-out) hover:bg-muted ${tile}`}>
              <Icon name="plus" />Picture, if it had one
            </button>
          )}
          <textarea aria-label="The post’s words" autoFocus value={text} maxLength={maxLength} disabled={disabled} onChange={(event) => onText(event.target.value)}
            placeholder="Paste the words of the post"
            className="focus-ring block min-h-[146px] w-full min-w-0 flex-1 resize-none rounded-[10px] bg-transparent px-1.5 py-1 type-compact !leading-[1.45] text-primary placeholder:text-secondary disabled:opacity-60" />
        </div>
      )}
    </FileDrop>
  );
}
