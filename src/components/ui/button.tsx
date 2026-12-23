import type { ComponentProps, ReactNode } from "react";
import { cva } from "class-variance-authority";
import { Spinner } from "./display";
import { Icon, type IconName } from "./icon";
import { Link } from "./link";
import { IconSwap } from "./motion-primitives";

const buttonVariants = cva(
  "focus-ring inline-flex shrink-0 items-center justify-center gap-2 rounded-full type-label transition-[opacity,background-color,color] duration-(--duration-quick) ease-(--ease-smooth-out) disabled:pointer-events-none",
  {
    variants: {
      variant: {
        primary: "bg-accent text-on-accent shadow-[var(--button-primary-shadow)] hover:opacity-90 disabled:not-aria-busy:bg-muted disabled:not-aria-busy:text-neutral disabled:not-aria-busy:shadow-none aria-busy:opacity-60",
        secondary: "bg-canvas text-primary shadow-[var(--button-secondary-shadow)] hover:bg-surface disabled:opacity-40",
        soft: "bg-surface text-primary hover:bg-muted disabled:opacity-40",
        quiet: "text-secondary hover:text-primary hover:bg-surface disabled:opacity-40",
        danger: "bg-danger-bg text-danger hover:opacity-80 disabled:opacity-40",
      },
      size: { sm: "h-9", md: "h-11", lg: "h-13" },
      iconOnly: { false: "", true: "" },
    },
    compoundVariants: [
      { size: "sm", iconOnly: false, className: "px-4" },
      { size: "md", iconOnly: false, className: "px-5.5" },
      { size: "lg", iconOnly: false, className: "px-7" },
      { size: "md", iconOnly: true, className: "w-11" },
      { size: "lg", iconOnly: true, className: "w-13" },
    ],
  },
);

type Native = Pick<ComponentProps<"button">, "type" | "disabled" | "onClick" | "name" | "value" | "form" | "ref" | "aria-label" | "aria-expanded" | "aria-pressed" | "aria-describedby">;

export type ButtonProps = Native & {
  children: ReactNode;
  variant?: "primary" | "secondary" | "quiet" | "danger";
  /** `sm` is only for rows inside a chart panel. */
  size?: "sm" | "md" | "lg";
  icon?: IconName;
  trailingIcon?: IconName;
  loading?: boolean;
  /** Renders a link that looks like a button. */
  href?: string;
  /** The link opens in a new tab. */
  external?: boolean;
};

export function Button({
  children,
  variant = "secondary",
  size = "md",
  icon,
  trailingIcon,
  loading,
  href,
  external,
  type = "button",
  disabled,
  ...rest
}: ButtonProps) {
  const className = buttonVariants({ variant, size, iconOnly: false });
  const leading = (
    <IconSwap
      active={Boolean(loading)}
      idle={icon ? <Icon name={icon} /> : undefined}
      activeNode={<Spinner size="md" tone="current" decorative />}
    />
  );
  const content = (
    <>
      {leading}
      {children}
      {trailingIcon && <Icon name={trailingIcon} />}
    </>
  );
  if (href && !disabled && !loading) return <Link href={href} external={external} unstyled className={className}>{content}</Link>;
  return (
    <button {...rest} type={type} className={className} disabled={disabled || loading} aria-busy={loading || undefined}>
      {content}
    </button>
  );
}

/** Spreads remaining props so Radix `asChild` triggers (menu, tooltip) can attach to it. */
export function IconButton({
  icon,
  label,
  variant = "secondary",
  size = "md",
  loading,
  disabled,
  ...rest
}: Native & {
  icon: IconName;
  label: string;
  variant?: "primary" | "secondary" | "soft" | "quiet" | "danger";
  size?: "md" | "lg";
  loading?: boolean;
}) {
  return (
    <button
      type="button"
      {...rest}
      aria-label={label}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonVariants({ variant, size, iconOnly: true })}
    >
      <IconSwap
        active={Boolean(loading)}
        idle={<Icon name={icon} size="lg" />}
        activeNode={<Spinner size="lg" tone="current" decorative />}
      />
    </button>
  );
}
