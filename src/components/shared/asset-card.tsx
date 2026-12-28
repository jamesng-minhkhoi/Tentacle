import type { ReactNode } from "react";
import { IconButton, Link, Menu, mediaUrl, type MenuItem } from "@/components/ui";
import type { AssetKind } from "@/lib/types";

const tiles: Record<AssetKind, string> = {
  logo: "bg-surface text-neutral", art: "bg-tile-warm text-neutral", screenshot: "bg-tile-blue text-neutral", recording: "bg-tile-blue text-neutral",
  photo: "bg-tile-green text-neutral", quote: "bg-tile-warm text-tile-warm-text", moment: "bg-info-bg text-neutral",
};
const pictures: Partial<Record<AssetKind, string>> = {
  logo: "size-26 rounded-[26%] object-cover",
  art: "size-28 rounded-[26%] bg-canvas object-contain",
  screenshot: "h-28 w-44 rounded-[10px] bg-canvas object-cover object-top shadow-[var(--shadow-tile)]",
  recording: "h-28 w-44 rounded-[10px] bg-canvas object-cover shadow-[var(--shadow-tile)]",
};
const glyphs = {
  code: <path d="M8 7l-5 5 5 5M16 7l5 5-5 5" />,
  picture: <><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="2" /><path d="M21 16l-5-5-9 9" /></>,
};

function Glyph({ name }: { name: keyof typeof glyphs }) {
  return (
    <svg aria-hidden width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      {glyphs[name]}
    </svg>
  );
}

function Picture({ kind, file, mime, text }: { kind: AssetKind; file: string | null; mime: string | null; text: string | null }) {
  const look = pictures[kind] ?? "size-full object-cover";
  if (file && mime?.startsWith("video/")) return <video src={mediaUrl(file)} muted playsInline preload="metadata" className={look} />;
  // Local files from /media: next/image would only re-encode what is already on this disk.
  // eslint-disable-next-line @next/next/no-img-element
  if (file) return <img src={mediaUrl(file)} alt="" loading="lazy" className={look} />;
  if (kind === "quote" && text) return <span className="px-6.5 text-center type-lead !leading-[1.35]"><span className="line-clamp-4">“{text}”</span></span>;
  return <Glyph name={kind === "moment" ? "code" : "picture"} />;
}

/** One asset. The whole card is the link or button; rare actions sit in a menu that shows on hover or focus. */
export function AssetCard({ href, onClick, selected, name, detail, kind, file, mime, text, isNew, menu }: {
  href?: string; onClick?: () => void; selected?: boolean; name: string; detail: string; kind: AssetKind; file: string | null; mime: string | null; text: string | null;
  isNew?: boolean; menu: MenuItem[];
}) {
  const inner = (
    <>
      <span className={`relative flex h-39 w-full items-center justify-center overflow-hidden rounded-card ${tiles[kind]} ${selected ? "ring-2 ring-primary" : ""}`}>
        <Picture kind={kind} file={file} mime={mime} text={text} />
        {isNew && <span className="absolute top-2.5 left-2.5 rounded-full bg-canvas px-2.25 py-1 type-micro !font-medium text-tag-new">New</span>}
      </span>
      <span className="line-clamp-2 type-compact break-words">{name}</span>
      <span className="-mt-1.25 truncate type-caption text-secondary">{detail}</span>
    </>
  );
  return (
    <li className="group relative min-w-0">
      {onClick ? (
        <button type="button" onClick={onClick} aria-pressed={selected} className="focus-ring flex w-full flex-col gap-2 rounded-card text-left text-primary">
          {inner}
        </button>
      ) : (
        <Link href={href ?? "#"} unstyled className="focus-ring flex flex-col gap-2 rounded-card text-left text-primary">
          {inner}
        </Link>
      )}
      <div className="absolute top-2 right-2 opacity-0 transition-opacity duration-(--duration-quick) ease-(--ease-smooth-out) group-focus-within:opacity-100 group-hover:opacity-100 has-data-[state=open]:opacity-100">
        <Menu trigger={<IconButton icon="more" label={`Options for ${name}`} />} items={menu} />
      </div>
    </li>
  );
}

/** Four 228px cards at the design width, which runs 32px into the page padding as drawn. */
export function AssetGrid({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 lg:-mr-8">
      {title && <h2 className="type-small text-secondary">{title}</h2>}
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(212px,1fr))] gap-6">{children}</ul>
    </section>
  );
}
