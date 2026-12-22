import type { ReactNode } from "react";
import { Icon, Link, PostThumb } from "@/components/ui";
import type { MediaItem } from "@/lib/types";

const sizes = {
  card: { box: "h-[316px] w-full rounded-tile", media: "rounded-sm", text: ["text-[12.9px] leading-[1.25]", "text-[10.7px] leading-[1.4]", "text-[9px] leading-[1.35]"] },
  variant: { box: "h-97 w-[218px] rounded-card", media: "rounded-sm", text: ["text-[15.7px] leading-[1.25]", "text-[13.1px] leading-[1.4]", "text-[11px] leading-[1.35]"] },
};
const step = (text: string) => (text.length <= 110 ? 0 : text.length <= 260 ? 1 : 2);

/** A Threads post as a tall card: its words, then its picture. Longer words are set smaller. */
export function FormatPreview({ text, media, size = "card", slot, whole }: {
  text: string; media?: MediaItem | null; size?: keyof typeof sizes;
  /** Marks where a picture goes when there isn't one yet. */ slot?: string;
  /** Shows the entire picture, for quote cards with words to read. */ whole?: boolean;
}) {
  const look = sizes[size];
  return (
    <span className={`relative flex flex-col overflow-hidden bg-canvas text-left text-ink shadow-[inset_0_0_0_1px_var(--border-default)] ${look.box}`}>
      <span className={`block min-h-0 overflow-hidden px-[9%] pt-[13%] pb-[8%] font-medium break-words whitespace-pre-line ${look.text[step(text)]}`}>{text}</span>
      {media && (
        <span className={`mx-[6%] mb-[12%] block min-h-[28%] flex-1 overflow-hidden ${look.media} ${whole ? "[&_img]:object-contain [&_img]:object-top" : ""}`}>
          <PostThumb media={media} size="fill" />
        </span>
      )}
      {!media && slot && (
        <span className="mx-[6%] mb-[12%] flex min-h-[28%] flex-1 items-center justify-center rounded-thumb border-[1.5px] border-dashed border-accent bg-accent-soft px-1.5 text-center type-label text-accent-soft-text">{slot}</span>
      )}
    </span>
  );
}

/** Columns of 178px formats, five at the design width. */
export function FormatGrid({ children }: { children: ReactNode }) {
  return <ul className="grid grid-cols-[repeat(auto-fill,minmax(172px,1fr))] gap-x-3.75 gap-y-5">{children}</ul>;
}

/** The whole card starts a remix. Remove shows on hover or focus. */
export function FormatCard({ href, name, detail, why, onRemove, children }: { href: string; name: string; detail: string; why: string; onRemove: () => void; children: ReactNode }) {
  return (
    <li className="group relative w-full">
      <Link href={href} unstyled className="focus-ring flex flex-col gap-2 rounded-tile text-primary" aria-label={`Remix ${name}. ${why}`}>
        {children}
        <span title={why} className="block">
          <span className="block truncate type-compact">{name}</span>
          <span className="block type-caption text-secondary">{detail}</span>
        </span>
      </Link>
      <button type="button" aria-label={`Remove ${name}`} onClick={onRemove}
        className="focus-ring absolute top-2 right-2 flex size-7 items-center justify-center rounded-full bg-canvas text-secondary opacity-0 shadow-[var(--shadow-hairline)] transition-opacity duration-(--duration-quick) ease-(--ease-smooth-out) group-hover:opacity-100 hover:text-primary focus-visible:opacity-100">
        <Icon name="close" size="sm" />
      </button>
    </li>
  );
}
