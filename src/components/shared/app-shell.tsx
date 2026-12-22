"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Icon, Link, ProductAvatar, Skeleton, SkeletonReveal, Text, type IconName } from "@/components/ui";

export type NavProduct = { name: string; href: string; areas: { label: string; href: string; icon: IconName }[] };

function NavItem({ href, label, leading }: { href: string; label: string; leading: ReactNode }) {
  const active = usePathname() === href;
  return (
    <Link
      href={href}
      unstyled
      aria-current={active ? "page" : undefined}
      className="focus-ring flex h-11 items-center gap-3 rounded-full px-3 type-body text-secondary transition-colors duration-(--duration-quick) ease-(--ease-smooth-out) hover:text-primary aria-[current=page]:bg-canvas aria-[current=page]:text-primary aria-[current=page]:shadow-[var(--shadow-hairline)]"
    >
      {leading}<span className="truncate">{label}</span>
    </Link>
  );
}

function ProductsSkeleton() {
  return (
    <div className="flex flex-col gap-3">
      {[0, 1].map((i) => (
        <div key={i} className="flex flex-col gap-1">
          <div className="flex h-11 items-center gap-3 px-3">
            <Skeleton shape="avatar" size="sm" />
            <Skeleton shape="line" width="md" />
          </div>
          <div className="flex flex-col gap-1 pl-7">
            <div className="flex h-11 items-center gap-3 px-3"><Skeleton shape="line" width="sm" /></div>
            <div className="flex h-11 items-center gap-3 px-3"><Skeleton shape="line" width="sm" /></div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Product-first navigation: Home, each product with its areas, Settings. */
export function AppShell({
  products,
  children,
  loading,
  emptyLabel = "No products yet",
  embedded,
}: {
  products: NavProduct[];
  children: ReactNode;
  loading?: boolean;
  emptyLabel?: string;
  embedded?: boolean;
}) {
  return (
    <div className={embedded ? "flex min-h-72 flex-col overflow-hidden rounded-lg md:flex-row" : "flex min-h-dvh flex-col md:flex-row"}>
      <nav aria-label="Main" className="flex shrink-0 flex-col gap-6 bg-surface p-3 md:w-60">
        <NavItem href="/" label="Home" leading={<Icon name="home" />} />
        <SkeletonReveal loading={loading} skeleton={<ProductsSkeleton />}>
          {products.length === 0 ? (
            <div className="px-3 py-2">
              <Text variant="small" tone="secondary">{emptyLabel}</Text>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {products.map((p) => (
                <div key={p.href} className="flex flex-col gap-1">
                  <NavItem href={p.href} label={p.name} leading={<ProductAvatar name={p.name} size="sm" />} />
                  <div className="flex flex-col gap-1 pl-7">
                    {p.areas.map((a) => <NavItem key={a.href} href={a.href} label={a.label} leading={<Icon name={a.icon} />} />)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SkeletonReveal>
        <div className="md:mt-auto">
          <NavItem href="/settings" label="Settings" leading={<Icon name="settings" />} />
        </div>
      </nav>
      <main className="min-w-0 flex-1">{children}</main>
    </div>
  );
}
