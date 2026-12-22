import type { MediaItem } from "@/lib/types";
import { cn } from "./cn";

const sizes = {
  toast: { box: "h-16 w-9 rounded-sm", text: "text-[6px]" },
  row: { box: "h-[103px] w-[58px] rounded-thumb", text: "text-[7.4px]" },
  media: { box: "h-[103px] w-[58px] rounded-[10px]", text: "text-[7.4px]" },
  fill: { box: "h-full w-full rounded-[inherit]", text: "text-[13px]" },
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
    <span aria-hidden className={cn(box, "bg-canvas px-[9%] py-[13%] font-medium leading-[1.25] text-ink shadow-[inset_0_0_0_1px_var(--border-default)]", sizes[size].text)}>{text}</span>
  );
}
