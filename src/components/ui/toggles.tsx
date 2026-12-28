"use client";
import { Checkbox as C, Switch as S } from "radix-ui";
import { useId, useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { cn } from "./cn";
import { Spinner } from "./display";
import { useFieldProps } from "./field";
import { IconSwap } from "./motion-primitives";

type BaseProps = {
  label: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  loading?: boolean;
  name?: string;
};

function ControlRow({
  id,
  label,
  hint,
  reverse,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  reverse?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex min-h-11 items-center", reverse ? "justify-between gap-4" : "gap-3")}>
      {reverse ? (
        <>
          <label htmlFor={id} className="type-body text-primary">{label}</label>
          {children}
        </>
      ) : (
        <>
          {children}
          <label htmlFor={id} className="flex min-w-0 flex-wrap items-baseline gap-x-2 type-body text-primary">{label}{hint && <span className="type-small text-secondary">{hint}</span>}</label>
        </>
      )}
    </div>
  );
}

/** `quiet`: the words next to it already say what it switches, so the label is only read aloud. */
export function Switch({ label, quiet, onCheckedChange, loading, disabled, ...props }: BaseProps & { quiet?: boolean }) {
  const id = useId();
  const rootRef = useRef<HTMLButtonElement>(null);
  const prevCheckedRef = useRef(props.checked);

  useLayoutEffect(() => {
    if (prevCheckedRef.current !== props.checked) {
      prevCheckedRef.current = props.checked;
      rootRef.current?.classList.add("is-init");
    }
  }, [props.checked]);

  const control = (
      <S.Root
        ref={rootRef}
        id={id}
        aria-label={quiet ? label : undefined}
        {...props}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        onCheckedChange={(v) => {
          rootRef.current?.classList.add("is-init");
          onCheckedChange?.(v);
        }}
        className="t-toggle focus-ring relative h-7 w-12 shrink-0 rounded-full bg-switch-off shadow-[var(--shadow-hairline)] data-[state=checked]:bg-primary disabled:opacity-40"
      >
        <S.Thumb className="t-toggle-thumb ml-0.5 flex size-6 items-center justify-center rounded-full bg-canvas shadow-[var(--shadow-float)]">
          <IconSwap
            active={Boolean(loading)}
            idle={<span aria-hidden="true" className="size-3.5" />}
            activeNode={<Spinner size="sm" tone="primary" decorative />}
          />
        </S.Thumb>
      </S.Root>
  );
  return quiet ? control : <ControlRow id={id} label={label} reverse>{control}</ControlRow>;
}

function CheckboxGlyph({ pathRef, indeterminate }: { pathRef: RefObject<SVGPathElement | null>; indeterminate: boolean }) {
  return (
    <svg viewBox="0 0 12 12" fill="none" aria-hidden className="size-3.5">
      <path
        ref={pathRef}
        d={indeterminate ? "M2.5 6H9.5" : "M2 6.5L4.8 9.5L10 2.5"}
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CheckboxContent({ loading, pathRef, indeterminate, spinnerClass }: {
  loading: boolean; pathRef: RefObject<SVGPathElement | null>; indeterminate: boolean; spinnerClass?: string;
}) {
  return (
    <IconSwap
      active={loading}
      idle={<C.Indicator forceMount className="flex items-center justify-center"><CheckboxGlyph pathRef={pathRef} indeterminate={indeterminate} /></C.Indicator>}
      activeNode={<span className={spinnerClass}><Spinner size="sm" tone="current" decorative /></span>}
    />
  );
}

export function Checkbox({
  label,
  hint,
  onCheckedChange,
  checked,
  indeterminate,
  loading,
  disabled,
  variant = "row",
  ...props
}: BaseProps & { hint?: string; indeterminate?: boolean; variant?: "row" | "pill" | "compact" }) {
  const fallbackId = useId();
  const field = useFieldProps();
  const id = field.id ?? fallbackId;
  const pathRef = useRef<SVGPathElement>(null);
  const busy = Boolean(loading);
  const mixed = Boolean(indeterminate);

  useLayoutEffect(() => {
    const path = pathRef.current;
    if (!path || typeof path.getTotalLength !== "function") return;
    const len = Math.ceil(path.getTotalLength()) + 1;
    path.style.setProperty("--check-len", String(len));
  }, [mixed]);

  const rootProps = {
    id,
    "aria-describedby": field["aria-describedby"],
    "aria-invalid": field["aria-invalid"],
    ...props,
    checked: mixed ? "indeterminate" as const : checked,
    disabled: disabled || busy,
    "aria-busy": busy || undefined,
    onCheckedChange: (v: C.CheckedState) => onCheckedChange?.(v === true),
  };

  if (variant === "compact") return (
    <div className="flex min-h-7 items-center gap-2.5">
      <C.Root {...rootProps} className="t-check focus-ring flex size-4 shrink-0 items-center justify-center rounded-xs border border-secondary text-canvas data-[state=checked]:border-primary data-[state=checked]:bg-primary">
        <CheckboxContent loading={busy} pathRef={pathRef} indeterminate={mixed} />
      </C.Root>
      <label htmlFor={id} className="flex min-h-7 flex-1 items-center type-small wrap-anywhere">{label}</label>
    </div>
  );
  if (variant === "pill") {
    return (
      <C.Root {...rootProps} className="t-check group focus-ring inline-flex h-9 shrink-0 items-center gap-2 rounded-full bg-canvas px-3.5 type-label text-primary shadow-[var(--shadow-hairline)] data-[state=checked]:shadow-[inset_0_0_0_1.5px_var(--text-primary)] disabled:opacity-40">
        <span className="flex size-4 shrink-0 items-center justify-center rounded-xs border border-border text-canvas transition-colors duration-(--duration-quick) ease-(--ease-smooth-out) group-data-[state=checked]:border-primary group-data-[state=checked]:bg-primary group-data-[state=indeterminate]:border-primary group-data-[state=indeterminate]:bg-primary">
          <CheckboxContent loading={busy} pathRef={pathRef} indeterminate={mixed} />
        </span>
        <span>{label}</span>
      </C.Root>
    );
  }

  return (
    <ControlRow id={id} label={label} hint={hint}>
      <C.Root {...rootProps} className="t-check group focus-ring flex size-6 shrink-0 items-center justify-center rounded-sm bg-canvas text-canvas shadow-[var(--shadow-hairline)] data-[state=checked]:bg-primary data-[state=indeterminate]:bg-primary disabled:opacity-40 aria-invalid:outline-1 aria-invalid:outline-solid aria-invalid:outline-danger">
        <CheckboxContent loading={busy} pathRef={pathRef} indeterminate={mixed} spinnerClass="inline-flex text-primary group-data-[state=checked]:text-canvas group-data-[state=indeterminate]:text-canvas" />
      </C.Root>
    </ControlRow>
  );
}
