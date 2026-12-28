"use client";
import { useMemo, useRef, useState } from "react";
import { Icon, Popover } from "@/components/ui";
import { commonLanguages, languageCode, languageName, ownLanguageName } from "@/lib/languages";

export const allLanguagesValue = "all";

export type LanguageOption = { code: string; name: string; own: string };

/** Searchable language options: product languages first, then common languages, plus any valid typed BCP 47 code. */
export function buildLanguageOptions(query: string, productCodes: string[], exclude: string[] = []): {
  product: LanguageOption[];
  other: LanguageOption[];
  custom: LanguageOption | null;
} {
  const skip = new Set(exclude);
  const toOption = (code: string): LanguageOption => ({ code, name: languageName(code), own: ownLanguageName(code) });
  const q = query.trim().toLowerCase();
  const matches = (opt: LanguageOption) => !q || opt.name.toLowerCase().includes(q) || opt.own.toLowerCase().includes(q) || opt.code.toLowerCase().includes(q);
  const product = [...new Set(productCodes)].filter((c) => !skip.has(c)).map(toOption).filter(matches);
  const inProduct = new Set(productCodes);
  const other = commonLanguages.filter((c) => !inProduct.has(c) && !skip.has(c)).map(toOption).filter(matches);
  const parsed = q ? languageCode(query.trim()) : null;
  const known = parsed && (product.some((o) => o.code === parsed) || other.some((o) => o.code === parsed) || skip.has(parsed));
  const custom = parsed && !known ? toOption(parsed) : null;
  return { product, other, custom };
}

function LanguageOptionRow({ option, selected, onPick }: { option: LanguageOption; selected: boolean; onPick: (code: string) => void }) {
  const same = option.name.toLowerCase() === option.own.toLowerCase();
  return (
    <button type="button" role="option" aria-selected={selected} onClick={() => onPick(option.code)}
      className="focus-ring flex min-h-9 w-full items-center justify-between gap-2 rounded-sm px-2.5 py-1.5 text-left type-compact hover:bg-surface">
      <span className="min-w-0 wrap-anywhere">
        <span className="text-primary">{option.name}</span>
        {!same && <span className="ml-1.5 text-secondary">{option.own}</span>}
      </span>
      {selected && <span className="shrink-0 text-primary"><Icon name="check" size="sm" /></span>}
    </button>
  );
}

function SpecialOption({ label, selected, onPick }: { label: string; selected: boolean; onPick: () => void }) {
  return (
    <button type="button" role="option" aria-selected={selected} onClick={onPick}
      className="focus-ring flex min-h-9 w-full items-center justify-between gap-2 rounded-sm px-2.5 py-1.5 text-left type-compact hover:bg-surface">
      <span>{label}</span>
      {selected && <Icon name="check" size="sm" />}
    </button>
  );
}

export function triggerText(value: string, allowAll?: boolean) {
  if (allowAll && (!value || value === allLanguagesValue)) return "Every language";
  if (value === "none") return "No words";
  return value ? languageName(value) : "Language";
}

function TriggerContent({ variant, label, value, allowAll }: {
  variant: "pill" | "chip" | "inline"; label?: string; value: string; allowAll?: boolean;
}) {
  if (variant === "inline") {
    return (
      <span className="inline-flex h-7 items-center gap-1 rounded-full px-1.5 type-label text-primary hover:underline">
        <Icon name="plus" size="sm" /><span>{label ?? "Language"}</span>
      </span>
    );
  }
  const text = label ?? triggerText(value, allowAll);
  if (variant === "chip") {
    return (
      <span className="inline-flex min-h-6 max-w-full items-center gap-1.25 rounded-full bg-neutral-bg px-2.5 type-caption !leading-4 !font-medium text-neutral hover:bg-muted">
        <Icon name="language" size="sm" /><span className="min-w-0 truncate">{text}</span><Icon name="chevron-down" size="sm" />
      </span>
    );
  }
  return (
    <span className="inline-flex h-9 max-w-[220px] items-center gap-1.5 rounded-full bg-surface px-3.5 type-label text-primary hover:bg-muted">
      <Icon name="language" size="sm" /><span className="min-w-0 truncate !leading-5">{text}</span><Icon name="chevron-down" size="sm" />
    </span>
  );
}

export type LanguagePickerProps = {
  value: string;
  onChange: (code: string) => void;
  productLanguages: string[];
  productName?: string;
  allowAll?: boolean;
  allowNone?: boolean;
  exclude?: string[];
  variant?: "pill" | "chip" | "inline";
  label?: string;
  ariaLabel?: string;
  disabled?: boolean;
  align?: "start" | "end";
};

function OptionSection({ title, options, value, pick }: { title: string; options: LanguageOption[]; value: string; pick: (code: string) => void }) {
  if (!options.length) return null;
  return (
    <>
      <div className="px-2.5 pt-2 pb-1 type-caption text-secondary">{title}</div>
      {options.map((opt) => <LanguageOptionRow key={opt.code} option={opt} selected={value === opt.code} onPick={pick} />)}
    </>
  );
}

function OptionGroups({ query, productLanguages, productName, value, allowAll, allowNone, exclude, pick }: {
  query: string; productLanguages: string[]; productName?: string; value: string;
  allowAll?: boolean; allowNone?: boolean; exclude?: string[]; pick: (code: string) => void;
}) {
  const { product, other, custom } = useMemo(() => buildLanguageOptions(query, productLanguages, exclude), [query, productLanguages, exclude]);
  const showSpecial = !query.trim();
  const empty = !product.length && !other.length && !custom && !(showSpecial && (allowAll || allowNone));
  const sectionLabel = productName ? `${productName}’s languages` : "This product";
  return (
    <div role="listbox" aria-label="Languages" className="flex max-h-72 flex-col overflow-y-auto px-1.5 pb-1.5">
      {showSpecial && allowAll && <SpecialOption label="Every language" selected={value === allLanguagesValue} onPick={() => pick(allLanguagesValue)} />}
      {showSpecial && allowNone && <SpecialOption label="No words, fits every language" selected={value === "none"} onPick={() => pick("none")} />}
      <OptionSection title={sectionLabel} options={product} value={value} pick={pick} />
      {custom && <OptionSection title="Add language" options={[custom]} value={value} pick={pick} />}
      <OptionSection title={product.length ? "More languages" : "Languages"} options={other} value={value} pick={pick} />
      {empty && <div className="px-2.5 py-3 text-center type-small text-secondary">No match. Try a language name or code like pt-BR.</div>}
    </div>
  );
}

/** Searchable language picker reused across Formats, Writing rules, Assets, Composer and Remix. */
export function LanguagePicker(props: LanguagePickerProps) {
  const { value, onChange, variant = "pill", allowAll, label, ariaLabel, disabled, align = "start" } = props;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const pick = (code: string) => { onChange(code); setQuery(""); setOpen(false); };
  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
    e.preventDefault();
    const { product, other, custom } = buildLanguageOptions(query, props.productLanguages, props.exclude);
    const first = custom?.code ?? product[0]?.code ?? other[0]?.code;
    if (first) pick(first);
  };
  const accessible = ariaLabel ?? (variant === "inline" ? "Add language" : `Language: ${triggerText(value, allowAll)}`);
  return (
    <Popover open={open} onOpenChange={(next) => { setOpen(next); if (!next) setQuery(""); }}
      label="Choose a language" size="flush" align={align} sideOffset={8}
      onOpenAutoFocus={(e) => { e.preventDefault(); inputRef.current?.focus(); }}
      trigger={
        <button type="button" disabled={disabled} aria-label={accessible} className="focus-ring max-w-full rounded-full text-left disabled:opacity-40">
          <TriggerContent variant={variant} label={label} value={value} allowAll={allowAll} />
        </button>
      }>
      <div className="flex items-center gap-2 border-b border-border px-3 py-2.5">
        <span className="shrink-0 text-secondary"><Icon name="search" size="sm" /></span>
        <input ref={inputRef} type="search" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onKeyDown}
          placeholder="Find or add a language" aria-label="Find or add a language"
          className="w-full min-w-0 bg-transparent type-compact text-primary outline-none placeholder:text-secondary" />
      </div>
      <OptionGroups {...props} query={query} pick={pick} />
    </Popover>
  );
}

/** Radio toggle between Every language and Only these, with removable chips and + Language. */
export function LanguageScopeFields({ legend, languages, onChange, productLanguages, productName, defaultCode }: {
  legend: string; languages: string[] | null; onChange: (next: string[] | null) => void;
  productLanguages: string[]; productName?: string; defaultCode?: string;
}) {
  const limited = Boolean(languages?.length);
  const selected = languages ?? [];
  const fallback = defaultCode && defaultCode !== allLanguagesValue ? defaultCode : productLanguages[0] ?? "en";
  const add = (code: string) => { if (!selected.includes(code)) onChange([...selected, code]); };
  const remove = (code: string) => {
    const next = selected.filter((c) => c !== code);
    onChange(next.length ? next : null);
  };
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1 type-caption !leading-4 text-secondary">{legend}</legend>
      <label className="flex min-h-7.5 items-center gap-2.5 type-compact !leading-[19px]">
        <input type="radio" className="size-4 shrink-0 accent-primary" checked={!limited} onChange={() => onChange(null)} />
        Every language
      </label>
      <label className="flex min-h-7.5 items-center gap-2.5 type-compact !leading-[19px]">
        <input type="radio" className="size-4 shrink-0 accent-primary" checked={limited} onChange={() => { if (!limited) onChange([fallback]); }} />
        Only these
      </label>
      {limited && (
        <div className="ml-6.5 flex flex-wrap items-center gap-1.5">
          {selected.map((code) => (
            <span key={code} className="inline-flex min-h-7 max-w-full items-center gap-1 rounded-full bg-neutral-bg py-0.5 pr-1.5 pl-2.5 type-caption !font-medium text-neutral">
              <span className="min-w-0 truncate">{languageName(code)}</span>
              <button type="button" aria-label={`Remove ${languageName(code)}`} onClick={() => remove(code)} className="focus-ring grid size-5 shrink-0 place-items-center rounded-full text-secondary hover:text-primary">
                <Icon name="close" size="sm" />
              </button>
            </span>
          ))}
          <LanguagePicker variant="inline" value="" productLanguages={productLanguages} productName={productName} exclude={selected} onChange={add} />
        </div>
      )}
    </fieldset>
  );
}

/** Label chip for rules, hooks, tone and formats: one name in neutral, 2+ in amber. */
export function LanguageChip({ languages, onChange, productLanguages, productName, subtleWhenAll, locked }: {
  languages?: string[] | null; onChange?: (next: string[] | null) => void;
  productLanguages: string[]; productName?: string; subtleWhenAll?: boolean; locked?: boolean;
}) {
  const [open, setOpen] = useState(false);
  if (locked) return null;
  const list = languages?.filter(Boolean) ?? [];
  const label = !list.length ? "Every language" : list.length === 1 ? languageName(list[0]) : `${list.length} languages`;
  const tone = list.length > 1 ? "bg-waiting-bg text-waiting" : "bg-neutral-bg text-neutral";
  const quiet = !list.length && subtleWhenAll;
  const chip = (
    <span className={`inline-flex min-h-6 max-w-full items-center gap-1 rounded-full px-2.5 type-caption !leading-4 !font-medium ${tone} ${quiet ? "pointer-fine:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100" : ""}`}>
      {list.length > 0 && <Icon name="language" size="sm" />}
      <span className="min-w-0 truncate">{label}</span>
    </span>
  );
  if (!onChange) return list.length || !subtleWhenAll ? chip : null;
  return (
    <Popover open={open} onOpenChange={setOpen} label="Use it in" size="panel" sideOffset={8}
      trigger={<button type="button" aria-label={`Language: ${label}`} className="focus-ring max-w-full rounded-full text-left">{chip}</button>}>
      <LanguageScopeFields legend="Use it in" languages={list.length ? list : null} onChange={onChange}
        productLanguages={productLanguages} productName={productName} />
    </Popover>
  );
}
