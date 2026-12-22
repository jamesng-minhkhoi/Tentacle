import NextLink from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "./cn";

const inlineLinkClass =
  "focus-ring rounded-xs text-primary underline decoration-border underline-offset-4 transition-colors duration-(--duration-quick) ease-(--ease-smooth-out) hover:decoration-current";

export type LinkProps = {
  href: string;
  children: ReactNode;
  external?: boolean;
  unstyled?: boolean;
  className?: string;
  "aria-current"?: ComponentProps<"a">["aria-current"];
  "aria-label"?: string;
  /** Runs before the page changes; `preventDefault` keeps the person here. */
  onClick?: ComponentProps<"a">["onClick"];
};

/** Single Next.js link wrapper for inline links, Button hrefs, and navigation items. */
export function Link({ href, children, external, unstyled, className, ...rest }: LinkProps) {
  return (
    <NextLink
      href={href}
      {...(external && { target: "_blank", rel: "noreferrer" })}
      {...rest}
      className={unstyled ? className : cn(inlineLinkClass, className)}
    >
      {children}
    </NextLink>
  );
}
