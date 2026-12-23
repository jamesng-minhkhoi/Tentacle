import type { Module, Product } from "./types";

/** In the order Settings and the sidebar show them. */
export const modules = {
  posts: { name: "Socials", description: "Create, schedule and learn from posts", icon: "posts" },
  website: { name: "Website", description: "Google and AI search, and deploys", icon: "globe" },
  mobile: { name: "Mobile app", description: "App Store and Google Play: installs, reviews and keywords", icon: "phone" },
  development: { name: "Development", description: "Releases and what changed", icon: "code" },
  revenue: { name: "Revenue", description: "Sales, subscriptions and churn", icon: "dollar" },
} as const satisfies Record<Module, { name: string; description: string; icon: string }>;

export const moduleIds = Object.keys(modules) as Module[];
export const isModule = (value: unknown): value is Module => typeof value === "string" && Object.hasOwn(modules, value);
export const isOn = (product: Pick<Product, "modules">, ...any: Module[]) => any.some((m) => product.modules.includes(m));

/** A product's own settings, with one row already open when it is named. */
export const settingsOf = (slug: string, row?: string) => `/p/${slug}/settings${row ? `?open=${encodeURIComponent(row)}` : ""}`;
