import type { ComponentProps, ReactNode } from "react";

const tones = { primary: "text-primary", secondary: "text-secondary hover:text-primary", danger: "text-danger" };

/** A button inside a sentence: "Goes out today at 9:00". Passes other props on, so Menu can open from it. */
export function TextButton({ children, tone = "primary", underline = true, ...rest }: Pick<ComponentProps<"button">, "onClick" | "disabled" | "aria-pressed" | "aria-label" | "ref"> & {
  children: ReactNode; tone?: keyof typeof tones; underline?: boolean;
}) {
  return (
    <button type="button" {...rest}
      className={`focus-ring rounded-xs type-label !leading-[normal] transition-colors duration-(--duration-quick) ease-(--ease-smooth-out) disabled:pointer-events-none disabled:opacity-40 ${tones[tone]} ${underline ? "underline underline-offset-3" : ""}`}>
      {children}
    </button>
  );
}
