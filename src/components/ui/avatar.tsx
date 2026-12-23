"use client";
import { Avatar as A } from "radix-ui";
import { parseIcon } from "@/lib/product-icon";
import { cn } from "./cn";
import { Skeleton } from "./display";
import { SkeletonReveal } from "./motion-primitives";
import { mediaUrl } from "./post-thumb";
import { symbolGlyphs } from "./symbols";

const sizes = { sm: "size-7 type-small", md: "size-10 type-body", choice: "size-11 type-subheading", lg: "size-14 type-subheading" };

/** Squircle, like an app icon (S3). Shows the product's picture or symbol, or its first letter. */
export function ProductAvatar({
  name = "",
  icon,
  size = "md",
  loading,
  quiet,
  tile,
}: {
  name?: string;
  /** As saved on the product: see `src/lib/product-icon.ts`. */
  icon?: string | null;
  size?: keyof typeof sizes;
  loading?: boolean;
  /** Follows the color of the row it sits in. */
  quiet?: boolean;
  /** White with a soft shadow, like an app on a phone. */
  tile?: boolean;
}) {
  const { file, symbol } = (icon && parseIcon(icon)) || {};
  const Glyph = symbol && symbolGlyphs[symbol];
  const glyph = size === "sm" ? 16 : 20;
  return (
    <SkeletonReveal inline loading={loading} skeleton={<Skeleton shape="avatar" size={size === "choice" ? "md" : size} />}>
      <A.Root key={file} aria-hidden className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-[var(--product-icon-radius)]", tile ? "bg-canvas shadow-[var(--shadow-float)]" : "bg-muted", !quiet && "text-primary", sizes[size])}>
        {file && <A.Image src={mediaUrl(file)} alt="" className="size-full object-cover" />}
        <A.Fallback>{Glyph ? <Glyph width={glyph} height={glyph} /> : Array.from(name.trim())[0]?.toUpperCase() ?? "?"}</A.Fallback>
      </A.Root>
    </SkeletonReveal>
  );
}
