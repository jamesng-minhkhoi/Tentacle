"use client";
import type { ComponentProps } from "react";
import { cn } from "./cn";
import { Spinner } from "./display";
import { useFieldProps } from "./field";
import { Icon, type IconName } from "./icon";
import { IconSwap } from "./motion-primitives";
import { fieldSurface, readOnlySurface } from "./surfaces";

type Shared = "onKeyDown" | "name" | "value" | "defaultValue" | "onChange" | "onBlur" | "placeholder" | "disabled" | "required" | "readOnly" | "maxLength" | "autoFocus" | "autoComplete" | "aria-label";

export function Input({
  icon,
  loading,
  disabled,
  ...props
}: Pick<ComponentProps<"input">, Shared | "type" | "min" | "max" | "step" | "ref"> & {
  icon?: IconName;
  loading?: boolean;
}) {
  const field = useFieldProps();
  return (
    <div className="relative">
      {icon && (
        <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-secondary">
          <Icon name={icon} />
        </span>
      )}
      <input
        {...field}
        {...props}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        className={cn(
          fieldSurface,
          readOnlySurface,
          "h-11 rounded-full placeholder:text-secondary",
          icon ? "pl-11" : "pl-5",
          loading ? "pr-11" : "pr-5",
        )}
      />
      <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center">
        <IconSwap
          active={Boolean(loading)}
          idle={<span aria-hidden="true" className="size-4" />}
          activeNode={<Spinner size="md" tone="secondary" decorative />}
        />
      </span>
    </div>
  );
}

export function Textarea({
  rows = 4,
  loading,
  disabled,
  ...props
}: Pick<ComponentProps<"textarea">, Shared | "rows" | "ref"> & { loading?: boolean }) {
  const field = useFieldProps();
  return (
    <div className="relative">
      <textarea
        {...field}
        {...props}
        rows={rows}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        className={cn(
          fieldSurface,
          readOnlySurface,
          "block resize-y rounded-md py-3 pl-5 placeholder:text-secondary",
          loading ? "pr-11" : "pr-5",
        )}
      />
      <span className="pointer-events-none absolute top-3.5 right-4 flex items-center">
        <IconSwap
          active={Boolean(loading)}
          idle={<span aria-hidden="true" className="size-4" />}
          activeNode={<Spinner size="md" tone="secondary" decorative />}
        />
      </span>
    </div>
  );
}
