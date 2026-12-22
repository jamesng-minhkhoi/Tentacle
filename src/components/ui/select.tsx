"use client";
import { Select as S } from "radix-ui";
import { cn } from "./cn";
import { Spinner } from "./display";
import { useFieldProps } from "./field";
import { Icon } from "./icon";
import { IconSwap } from "./motion-primitives";
import { fieldSurface, optionRow, popoverSurface } from "./surfaces";

export type SelectOption = { value: string; label: string; disabled?: boolean };

export function Select({
  options,
  placeholder = "Choose…",
  emptyText = "No options",
  loading,
  disabled,
  ...props
}: {
  options: SelectOption[];
  placeholder?: string;
  emptyText?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  loading?: boolean;
  name?: string;
  "aria-label"?: string;
}) {
  const { "aria-label": ariaLabel, ...root } = props;
  const field = useFieldProps();
  return (
    <S.Root {...root} disabled={disabled || loading}>
      <S.Trigger
        {...field}
        aria-label={ariaLabel}
        aria-busy={loading || undefined}
        className={cn(fieldSurface, "flex h-11 items-center justify-between gap-2 rounded-full px-5 data-placeholder:text-secondary")}
      >
        <S.Value placeholder={placeholder} />
        <S.Icon>
          <IconSwap
            active={Boolean(loading)}
            idle={<Icon name="chevron-down" />}
            activeNode={<Spinner size="md" tone="current" decorative />}
          />
        </S.Icon>
      </S.Trigger>
      <S.Portal>
        <S.Content
          position="popper"
          sideOffset={6}
          className={cn(popoverSurface, "max-h-72 min-w-(--radix-select-trigger-width) overflow-hidden")}
        >
          <S.Viewport>
            {options.length === 0 ? (
              <div className="px-3 py-2.5 text-center type-small text-secondary">{emptyText}</div>
            ) : (
              options.map((o) => (
                <S.Item
                  key={o.value}
                  value={o.value}
                  disabled={o.disabled}
                  className={cn(optionRow, "justify-between gap-4")}
                >
                  <S.ItemText>{o.label}</S.ItemText>
                  <S.ItemIndicator><Icon name="check" /></S.ItemIndicator>
                </S.Item>
              ))
            )}
          </S.Viewport>
        </S.Content>
      </S.Portal>
    </S.Root>
  );
}
