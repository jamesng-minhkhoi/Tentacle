import { Link } from "@/components/ui";

/** Two ways to look at the same things. Each view keeps its own address, so Back and reload work. */
export function ViewSwitch({ label, views, compact }: { compact?: boolean; label: string; views: { label: string; href: string; current: boolean }[] }) {
  return (
    <nav aria-label={label} className={`flex rounded-full bg-surface p-1 ${compact ? "gap-0.5" : "gap-1"}`}>
      {views.map((view) => (
        <Link key={view.label} href={view.href} unstyled aria-current={view.current ? "page" : undefined}
          className={`focus-ring flex h-9 items-center rounded-full px-4 type-label transition-colors duration-(--duration-quick) ease-(--ease-smooth-out) hover:text-primary ${view.current ? "bg-canvas text-primary shadow-[var(--shadow-hairline)]" : "text-secondary"}`}>
          {view.label}
        </Link>
      ))}
    </nav>
  );
}
