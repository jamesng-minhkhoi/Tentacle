import { Icon, Link } from "@/components/ui";

export type Crumb = { label: string; /** The page you are on has none. */ href?: string };

/** Where a page sits, for pages the sidebar doesn't list. Every step but the last is a link back. */
export function Breadcrumb({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap items-center gap-1.5 type-body text-secondary">
        {items.map(({ label, href }, i) => (
          <li key={label} className="flex items-center gap-1.5">
            {i > 0 && <Icon name="chevron-right" size="sm" />}
            {href
              ? <Link href={href} unstyled className="focus-ring rounded-xs underline-offset-4 transition-colors duration-(--duration-quick) ease-(--ease-smooth-out) hover:text-primary hover:underline">{label}</Link>
              : <span aria-current="page">{label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
