import type { ReactNode } from "react";
import type { Tone } from "@/lib/ontology";
import { cn } from "./cn";
import { Icon, type IconName } from "./icon";

const tones: Record<Tone, string> = {
  neutral: "bg-neutral-bg text-neutral",
  info: "bg-info-bg text-info",
  waiting: "bg-waiting-bg text-waiting",
  success: "bg-success-bg text-success",
  danger: "bg-danger-bg text-danger",
};

export function Chip({ children, tone = "neutral", icon }: { children: ReactNode; tone?: Tone; icon?: IconName }) {
  return (
    <span className={cn("inline-flex h-6 w-fit shrink-0 items-center gap-1.5 rounded-full px-2.5 type-label transition-colors duration-(--duration-quick) ease-(--ease-in-out)", tones[tone])}>
      {icon && <Icon name={icon} size="sm" />}
      {children}
    </span>
  );
}

export function Panel({ children, size = "md" }: { children: ReactNode; size?: "md" | "lg" }) {
  return <div className={cn("min-w-0 bg-surface", size === "lg" ? "rounded-xl p-8 sm:p-12" : "rounded-lg p-6")}>{children}</div>;
}

export function Separator() {
  return <hr className="w-full border-0 border-t border-border" />;
}

const skeletons = {
  line: "h-4 w-full rounded-full",
  title: "h-7 w-48 rounded-full",
  heading: "h-8 w-32 rounded-full",
  subheading: "h-7 w-40 rounded-full",
  block: "h-24 w-full rounded-lg",
  avatar: "size-10 rounded-[var(--product-icon-radius)]",
  chip: "h-6 w-20 rounded-full",
  button: "h-11 w-28 rounded-full",
};

const avatarSizes = {
  sm: "size-7",
  md: "size-10",
  lg: "size-14",
};

const skeletonWidths = {
  sm: "w-20",
  md: "w-32",
  lg: "w-64",
  full: "w-full",
};

export function Skeleton({
  shape = "line",
  size,
  width,
}: {
  shape?: keyof typeof skeletons;
  size?: keyof typeof avatarSizes;
  width?: keyof typeof skeletonWidths;
}) {
  return (
    <div
      aria-hidden
      className={cn(
        "t-skel-pulse bg-muted",
        skeletons[shape],
        shape === "avatar" && size && avatarSizes[size],
        width && skeletonWidths[width],
      )}
    />
  );
}

const spinnerTones = {
  secondary: "text-secondary",
  primary: "text-primary",
  current: "text-current",
};

export function Spinner({
  label = "Loading",
  size = "lg",
  tone = "secondary",
  decorative = false,
}: {
  label?: string;
  size?: "sm" | "md" | "lg";
  tone?: keyof typeof spinnerTones;
  decorative?: boolean;
}) {
  return (
    <span
      role={decorative ? undefined : "status"}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative || undefined}
      className={cn("inline-flex animate-spin", spinnerTones[tone])}
    >
      <Icon name="loader" size={size} />
    </span>
  );
}
