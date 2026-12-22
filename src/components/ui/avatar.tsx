"use client";
import { Avatar as A } from "radix-ui";
import { cn } from "./cn";
import { Skeleton } from "./display";
import { SkeletonReveal } from "./motion-primitives";

const sizes = { sm: "size-7 type-small", md: "size-10 type-body", lg: "size-14 type-subheading" };

/** Squircle, like an app icon (S3). Falls back to the product's first letter. */
export function ProductAvatar({
  name = "",
  src,
  size = "md",
  loading,
  quiet,
}: {
  name?: string;
  src?: string;
  size?: keyof typeof sizes;
  loading?: boolean;
  /** Follows the color of the row it sits in. */
  quiet?: boolean;
}) {
  return (
    <SkeletonReveal inline loading={loading} skeleton={<Skeleton shape="avatar" size={size} />}>
      <A.Root aria-hidden className={cn("inline-flex shrink-0 items-center justify-center overflow-hidden rounded-[var(--product-icon-radius)] bg-muted", !quiet && "text-primary", sizes[size])}>
        {src && <A.Image src={src} alt="" className="size-full object-cover" />}
        <A.Fallback>{Array.from(name.trim())[0]?.toUpperCase() ?? "?"}</A.Fallback>
      </A.Root>
    </SkeletonReveal>
  );
}
