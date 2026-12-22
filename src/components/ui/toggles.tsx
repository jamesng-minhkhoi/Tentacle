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
  reverse,
  children,
}: {
  id: string;
  label: string;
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
          <label htmlFor={id} className="type-body text-primary">{label}</label>
        </>
      )}
    </div>
  );
}

export function Switch({ label, onCheckedChange, loading, disabled, ...props }: BaseProps) {
  const id = useId();
  const rootRef = useRef<HTMLButtonElement>(null);
  const prevCheckedRef = useRef(props.checked);

  useLayoutEffect(() => {
    if (prevCheckedRef.current !== props.checked) {
      prevCheckedRef.current = props.checked;
      rootRef.current?.classList.add("is-init");
    }
  }, [props.checked]);

  return (
    <ControlRow id={id} label={label} reverse>
      <S.Root
        ref={rootRef}
        id={id}
        {...props}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        onCheckedChange={(v) => {
          rootRef.current?.classList.add("is-init");
          onCheckedChange?.(v);
        }}
        className="t-toggle focus-ring relative h-7 w-12 shrink-0 rounded-full bg-muted shadow-[var(--shadow-hairline)] data-[state=checked]:bg-primary disabled:opacity-40"
      >
        <S.Thumb className="t-toggle-thumb ml-0.5 flex size-6 items-center justify-center rounded-full bg-canvas shadow-[var(--shadow-float)]">
          <IconSwap
            active={Boolean(loading)}
            idle={<span aria-hidden="true" className="size-3.5" />}
            activeNode={<Spinner size="sm" tone="primary" decorative />}
          />
        </S.Thumb>
      </S.Root>
    </ControlRow>
  );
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

export function Checkbox({
  label,
  onCheckedChange,
  checked,
  indeterminate,
  loading,
  disabled,
  ...props
}: BaseProps & { indeterminate?: boolean }) {
  const fallbackId = useId();
  const field = useFieldProps();
  const id = field.id ?? fallbackId;
  const pathRef = useRef<SVGPathElement>(null);

  useLayoutEffect(() => {
    const path = pathRef.current;
    if (!path || typeof path.getTotalLength !== "function") return;
    const len = Math.ceil(path.getTotalLength()) + 1;
    path.style.setProperty("--check-len", String(len));
  }, [indeterminate]);

  return (
    <ControlRow id={id} label={label}>
      <C.Root
        id={id}
        aria-describedby={field["aria-describedby"]}
        aria-invalid={field["aria-invalid"]}
        {...props}
        checked={indeterminate ? "indeterminate" : checked}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        onCheckedChange={(v) => onCheckedChange?.(v === true)}
        className="t-check group focus-ring flex size-6 shrink-0 items-center justify-center rounded-sm bg-canvas text-canvas shadow-[var(--shadow-hairline)] data-[state=checked]:bg-primary data-[state=indeterminate]:bg-primary disabled:opacity-40 aria-invalid:outline-1 aria-invalid:outline-solid aria-invalid:outline-danger"
      >
        <IconSwap
          active={Boolean(loading)}
          idle={
            <C.Indicator forceMount className="flex items-center justify-center">
              <CheckboxGlyph pathRef={pathRef} indeterminate={Boolean(indeterminate)} />
            </C.Indicator>
          }
          activeNode={
            <span className="inline-flex text-primary group-data-[state=checked]:text-canvas group-data-[state=indeterminate]:text-canvas">
              <Spinner size="sm" tone="current" decorative />
            </span>
          }
        />
      </C.Root>
    </ControlRow>
  );
}
