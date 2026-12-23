import type { MediaItem } from "@/lib/types";
import { cn } from "./cn";

const sizes = {
  mini: { box: "h-[39px] w-[22px] rounded-[6px]", text: "p-[3px] text-[3px]" },
  month: { box: "h-[54px] w-[34px] rounded-[7px]", text: "p-1 text-[4.5px]" },
  next: { box: "h-[82px] w-[46px] rounded-[10px]", text: "px-1 py-1.5 text-[7.4px]" },
  toast: { box: "h-16 w-9 rounded-sm", text: "p-1 text-[6px]" },
  row: { box: "h-[103px] w-[58px] rounded-thumb", text: "px-1.5 py-2 text-[7.4px]" },
  media: { box: "h-[103px] w-[58px] rounded-[10px]", text: "px-1.5 py-2 text-[7.4px]" },
  day: { box: "h-full w-full rounded-[inherit]", text: "px-2 pt-9 text-[8.5px]" },
  tile: { box: "h-full w-full rounded-[inherit]", text: "px-4 py-6 text-[15.7px]" },
  fill: { box: "h-full w-full rounded-[inherit]", text: "px-5 py-7 text-[13px]" },
};

export const mediaUrl = (file: string) => (file.startsWith("/") ? file : `/media/${file}`);

/** A post as a small picture: its first media, or its words when it has none. */
export function PostThumb({ media, text, size = "row", alt = "" }: { media?: MediaItem; text?: string; size?: keyof typeof sizes; alt?: string }) {
  const box = cn("relative block shrink-0 overflow-hidden", sizes[size].box);
  if (media?.mime.startsWith("video/")) return <video src={mediaUrl(media.file)} muted playsInline preload="metadata" aria-label={alt} className={cn(box, "object-cover")} />;
  // Local files from /media: next/image would only re-encode what is already on this disk.
  // eslint-disable-next-line @next/next/no-img-element
  if (media) return <img src={mediaUrl(media.file)} alt={alt} className={cn(box, "object-cover")} />;
  return (
    <span aria-hidden className={cn(box, "bg-canvas font-medium leading-[1.25] wrap-anywhere text-ink shadow-[inset_0_0_0_1px_var(--border-default)]", sizes[size].text)}>{text}</span>
  );
}
