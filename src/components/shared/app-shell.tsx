"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { IconButton, Link, ProductAvatar, Skeleton, Text } from "@/components/ui";

/** `exact`: only current on its own address, not on pages below it. */
export type NavPage = { label: string; href: string; count?: number; exact?: boolean; /** Another address that belongs to this row. */ also?: string };
export type NavArea = { label: string; href: string; pages?: { label?: string; items: NavPage[] }[] };
export type NavProduct = { name: string; href: string; iconSrc?: string; areas: NavArea[] };

const row = "focus-ring flex shrink-0 items-center rounded-full px-3 transition-colors duration-(--duration-quick) ease-(--ease-smooth-out) hover:text-primary aria-[current=page]:bg-canvas aria-[current=page]:text-primary aria-[current=page]:shadow-[var(--shadow-hairline)]";

function NavRow({ href, label, leading, indent, open }: { href: string; label: string; leading?: ReactNode; indent?: boolean; open?: boolean }) {
  const active = usePathname() === href;
  return (
    <Link href={href} unstyled aria-current={active && !open ? "page" : undefined}
      className={`${row} h-9 gap-2.5 type-body ${open ? "text-primary" : "text-secondary"} ${indent ? "ml-9.5" : ""}`}>
      {leading}<span className="truncate">{label}</span>
    </Link>
  );
}

function SubRow({ href, label, count, exact, also }: NavPage) {
  const path = usePathname();
  const active = path === href || path === also || (!exact && path.startsWith(`${href}/`));
  return (
    <Link href={href} unstyled aria-current={active ? "page" : undefined} className={`${row} ml-9.5 h-[33px] type-compact text-secondary`}>
      {label}{count ? <span className="ml-auto type-caption text-secondary tabular-nums">{count}</span> : null}
    </Link>
  );
}

const isInside = (path: string, product: NavProduct) => path === product.href || path.startsWith(`${product.href}/`);

function ProductNav({ product, first }: { product: NavProduct; first: boolean }) {
  const path = usePathname();
  // Outside every product, the first one stays open so its areas are one click away.
  const inside = isInside(path, product) || (first && !path.startsWith("/p/"));
  return (
    <>
      <NavRow href={product.href} label={product.name} open={(isInside(path, product) && path !== product.href) || (first && path === "/")} leading={<ProductAvatar name={product.name} src={product.iconSrc} size="sm" quiet />} />
      {inside && product.areas.map((area) => {
        const open = Boolean(area.pages) && path.startsWith(area.href);
        return (
          <div key={area.href} className="contents">
            <NavRow href={area.href} label={area.label} indent open={open} />
            {open && area.pages?.map((group, i) => (
              <div key={group.label ?? i} className="contents">
                {group.label && <div className="ml-9.5 px-3 pt-2 pb-0.5 type-caps text-label-muted">{group.label}</div>}
                {group.items.map((item) => <SubRow key={item.href} {...item} />)}
              </div>
            ))}
            {open && <div className="h-1.5 shrink-0" />}
          </div>
        );
      })}
      <div className="h-1.5 shrink-0" />
    </>
  );
}

export function NavSkeleton() {
  return <div aria-hidden className="flex flex-col gap-4 px-3 pt-3"><Skeleton width="md" /><Skeleton width="md" /><Skeleton width="sm" /></div>;
}

/** The same frame before the address is known: no links yet, so nothing is wrongly marked as current. */
export function AppShellLoading() {
  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <div className="w-full shrink-0 bg-surface px-6 py-4 lg:w-58"><div className="pb-3 type-brand">tentacle</div><NavSkeleton /></div>
      <main className="min-w-0 flex-1" />
    </div>
  );
}

/** Product-first navigation. Below 1024px it folds into a bar with a menu button. */
export function AppShell({ products, newProduct, children, loading, emptyLabel = "No products yet", embedded }: {
  products: NavProduct[]; newProduct?: ReactNode; children: ReactNode; loading?: boolean; emptyLabel?: string; embedded?: boolean;
}) {
  const path = usePathname();
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === path;
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => { if (e.key === "Escape") setOpenAt(null); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  return (
    <div className={`flex flex-col lg:flex-row ${embedded ? "min-h-72 overflow-hidden rounded-lg" : "min-h-dvh"}`}>
      <div className="flex items-center justify-between bg-surface py-2 pr-3 pl-6 lg:hidden">
        <span className="type-brand">tentacle</span>
        <IconButton icon={open ? "close" : "menu"} label={open ? "Close menu" : "Open menu"} aria-expanded={open} variant="quiet" onClick={() => setOpenAt(open ? null : path)} />
      </div>
      <nav aria-label="Main" className={`w-full shrink-0 flex-col gap-0.5 bg-surface px-3 py-4 lg:sticky lg:top-0 lg:flex lg:w-58 lg:overflow-y-auto ${embedded ? "" : "lg:h-dvh"} ${open ? "flex" : "hidden"}`}>
        <div className="hidden px-3 pb-3 type-brand lg:block">tentacle</div>
        <NavRow href="/" label="Home" />
        <div className="h-1.5 shrink-0" />
        {loading ? <NavSkeleton /> : products.map((p, i) => <ProductNav key={p.href} product={p} first={i === 0} />)}
        {!loading && products.length === 0 && <div className="px-3 py-2"><Text variant="small" tone="secondary">{emptyLabel}</Text></div>}
        {newProduct}
        <div className="grow" />
        <NavRow href="/settings" label="Settings" />
      </nav>
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
