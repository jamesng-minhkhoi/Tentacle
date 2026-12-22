import type { ReactNode } from "react";
import { cn } from "./cn";

const variants = { body: "type-body", small: "type-small", label: "type-label", subheading: "type-subheading" };
const tones = { primary: "text-primary", secondary: "text-secondary", accent: "text-accent-text", danger: "text-danger" };

export function Text({ children, variant = "body", tone = "primary", numeric, truncate }: {
  children: ReactNode;
  variant?: keyof typeof variants;
  tone?: keyof typeof tones;
  /** Tabular figures, for numbers that update or align (T6). */
  numeric?: boolean;
  truncate?: boolean;
}) {
  return (
    <p className={cn(variants[variant], tones[tone], numeric && "tabular-nums", truncate ? "truncate" : "break-words")}>
      {children}
    </p>
  );
}

const sizes = { display: "type-display max-sm:!text-[40px]", title: "type-title", heading: "type-heading", subheading: "type-subheading" };

export function Heading({ children, muted, serif, level = 2, size = "heading" }: {
  /** Sets the muted clause in the italic serif accent (T4). */
  serif?: boolean;
  children: ReactNode;
  /** Second clause of the two-tone headline (T4). Only rendered at title and display sizes. */
  muted?: ReactNode;
  level?: 1 | 2 | 3;
  size?: keyof typeof sizes;
}) {
  const Tag = `h${level}` as const;
  return (
    <Tag className={cn(sizes[size], "text-balance text-primary")}>
      {children}
      {muted && (size === "title" || size === "display") && <span className={cn("block text-display-muted", serif && "!font-[family-name:var(--font-serif)] italic")}>{muted}</span>}
    </Tag>
  );
}
