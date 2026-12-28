"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Icon, IconButton, Link, ProductAvatar, Skeleton, Text, type IconName } from "@/components/ui";
import { navCurrent, navRow, NavTree, type NavNode } from "./nav-tree";

export type NavProduct = { name: string; href: string; icon?: string | null; areas: NavNode[] };

function NavRow({ href, label, leading, open, also }: { href: string; label: string; leading?: ReactNode; open?: boolean; /** A page behind this one that has no row of its own. */ also?: string }) {
  const path = usePathname();
  const here = path === href;
  const current = here || path === also;
  return (
    <Link href={href} unstyled aria-current={here ? "page" : current ? "true" : undefined} className={`${navRow} h-9 gap-2.5 px-3 type-body ${current ? navCurrent : open ? "text-primary" : "text-secondary"}`}>
      {leading}<span className="truncate">{label}</span>
    </Link>
  );
}

/** As wide as a product's picture, so every name in the sidebar starts at the same place. */
const NavIcon = ({ name }: { name: IconName }) => <span className="flex w-7 shrink-0 justify-center"><Icon name={name} /></span>;

function ProductNav({ product, first }: { product: NavProduct; first: boolean }) {
  const path = usePathname();
  const inside = path === product.href || path.startsWith(`${product.href}/`);
  // Outside every product, the first one stays open so its pages are one click away.
  const open = inside || (first && !path.startsWith("/p/"));
  return (
    <>
      <NavRow href={product.href} label={product.name} open={open} also={`${product.href}/settings`} leading={<ProductAvatar name={product.name} icon={product.icon} size="sm" quiet />} />
      {open && product.areas.length > 0 && <NavTree id={product.href} nodes={product.areas} />}
      <div className="h-2.5 shrink-0" />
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
        <NavRow href="/" label="Home" leading={<NavIcon name="home" />} />
        <NavRow href="/places" label="Places" leading={<NavIcon name="map-pin" />} />
        <div className="h-1.5 shrink-0" />
        {loading ? <NavSkeleton /> : products.map((p, i) => <ProductNav key={p.href} product={p} first={i === 0} />)}
        {!loading && products.length === 0 && <div className="px-3 py-2"><Text variant="small" tone="secondary">{emptyLabel}</Text></div>}
        {newProduct}
        <div className="grow" />
        <NavRow href="/settings" label="Settings" leading={<NavIcon name="settings" />} />
      </nav>
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
