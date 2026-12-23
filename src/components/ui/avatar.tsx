"use client";
import {
  BookOpenIcon, BriefcaseIcon, CameraIcon, ChatCircleIcon, FileTextIcon, GameControllerIcon, GlobeIcon, HouseIcon, LeafIcon, LightningIcon, MusicNotesIcon,
  PawPrintIcon, RocketIcon, SnowflakeIcon, StorefrontIcon,
} from "@phosphor-icons/react/dist/ssr";
import { Avatar as A } from "radix-ui";
import { parseIcon, type SymbolId } from "@/lib/product-icon";
import { cn } from "./cn";
import { Skeleton } from "./display";
import { SkeletonReveal } from "./motion-primitives";
import { mediaUrl } from "./post-thumb";

const sizes = { sm: "size-7 type-small", md: "size-10 type-body", choice: "size-11 type-subheading", lg: "size-14 type-subheading" };
const glyphs: Record<SymbolId, typeof PawPrintIcon> = {
  paw: PawPrintIcon, game: GameControllerIcon, briefcase: BriefcaseIcon, document: FileTextIcon, globe: GlobeIcon, snowflake: SnowflakeIcon, rocket: RocketIcon, shop: StorefrontIcon,
  camera: CameraIcon, music: MusicNotesIcon, book: BookOpenIcon, house: HouseIcon, leaf: LeafIcon, lightning: LightningIcon, chat: ChatCircleIcon,
};

/** Squircle, like an app icon (S3). Shows the product's picture or symbol, or its first letter. */
export function ProductAvatar({
  name = "",
  icon,
  size = "md",
  loading,
  quiet,
}: {
  name?: string;
  /** As saved on the product: see `src/lib/product-icon.ts`. */
  icon?: string | null;
  size?: keyof typeof sizes;
  loading?: boolean;
  /** Follows the color of the row it sits in. */
  quiet?: boolean;
}) {
  const { file, symbol } = (icon && parseIcon(icon)) || {};
  const Glyph = symbol && glyphs[symbol];
  const glyph = size === "sm" ? 16 : 20;
  return (
    <SkeletonReveal inline loading={loading} skeleton={<Skeleton shape="avatar" size={size === "choice" ? "md" : size} />}>
      <A.Root key={file} aria-hidden className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-[var(--product-icon-radius)] bg-muted", !quiet && "text-primary", sizes[size])}>
        {file && <A.Image src={mediaUrl(file)} alt="" className="size-full object-cover" />}
        <A.Fallback>{Glyph ? <Glyph width={glyph} height={glyph} /> : Array.from(name.trim())[0]?.toUpperCase() ?? "?"}</A.Fallback>
      </A.Root>
    </SkeletonReveal>
  );
}
