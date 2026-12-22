"use client";
import { usePathname, useRouter } from "next/navigation";
import { useOptimistic, useTransition, type ReactNode } from "react";
import { Button, Link, Menu, PostThumb, ProductAvatar } from "@/components/ui";
import type { MediaItem } from "@/lib/types";
import { Sparkline, type SeriesColor } from "./chart-stat";

export function ProductRows({ children }: { children: ReactNode }) {
  return <ul>{children}</ul>;
}

export function ProductRow({ href, name, iconSrc, revenue, activity, points, color }: {
  href: string; name: string; iconSrc?: string; revenue: string; activity: string; points: number[]; color: SeriesColor;
}) {
  return (
    <li className="border-t border-chart-grid">
      <Link href={href} unstyled className="focus-ring grid grid-cols-[1.4fr_1fr_1fr_90px] items-center rounded-xs py-2.5 type-compact text-primary transition-colors duration-(--duration-quick) ease-(--ease-smooth-out) hover:bg-surface">
        <span className="flex min-w-0 items-center gap-2.5"><ProductAvatar name={name} src={iconSrc} size="sm" /><span className="truncate">{name}</span></span>
        <span className="text-secondary">{revenue}</span>
        <span className="text-secondary">{activity}</span>
        <Sparkline points={points} width={90} color={color} />
      </Link>
    </li>
  );
}

/** A post with its picture and one line about it: what goes out next, what did best. */
export function PostRow({ href, media, text, title, meta, external }: { href?: string; media?: MediaItem; text: string; title: string; meta: string; external?: boolean }) {
  const body = (
    <>
      <PostThumb size="next" media={media} text={text} />
      <span className="min-w-0">
        <span className="line-clamp-2 type-small text-primary">{title}</span>
        <span className="block type-caption text-secondary">{meta}</span>
      </span>
    </>
  );
  const row = "flex min-w-0 items-center gap-2.5";
  return <li>{href ? <Link href={href} external={external} unstyled className={`focus-ring rounded-sm ${row}`}>{body}</Link> : <div className={row}>{body}</div>}</li>;
}

/** A button that shows the current choice and opens the others. */
export function ChoiceMenu({ value, options, onChange, disabled }: { value: string; options: { value: string; label: string }[]; onChange: (value: string) => void; disabled?: boolean }) {
  const current = options.find((o) => o.value === value) ?? options[0];
  return (
    <Menu trigger={<Button disabled={disabled}><span className="max-w-48 truncate">{current?.label} <span aria-hidden>▾</span></span></Button>}
      items={options.map((o) => ({ label: o.label, icon: o.value === value ? "check" as const : undefined, onSelect: () => onChange(o.value) }))} />
  );
}

/** Keeps the chosen period in the address, so Back and reload keep it too. */
export function RangeMenu({ value, unit, options }: { value: number; unit: "days" | "weeks"; options: number[] }) {
  const router = useRouter();
  const path = usePathname();
  const [, start] = useTransition();
  const [shown, setShown] = useOptimistic(value);
  return (
    <ChoiceMenu value={String(shown)} options={options.map((n) => ({ value: String(n), label: `Last ${n} ${unit}` }))}
      onChange={(next) => start(() => { setShown(Number(next)); router.push(`${path}?${unit}=${next}`, { scroll: false }); })} />
  );
}
