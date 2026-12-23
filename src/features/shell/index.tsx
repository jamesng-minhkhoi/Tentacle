import { connection } from "next/server";
import type { ReactNode } from "react";
import { AppShell, type NavNode, type NavProduct } from "@/components/shared";
import { NewProduct } from "@/features/products";
import { isOn } from "@/lib/modules";
import type { Product } from "@/lib/types";
import { listDrafts, listPosts } from "@/server/db/posts";
import { listProducts } from "@/server/db/products";

async function toNav(product: Product): Promise<NavProduct> {
  const home = `/p/${product.slug}`;
  const socials = `${home}/socials`;
  const [drafts, queued] = await Promise.all([
    listDrafts(product.id), listPosts(product.id, ["scheduled", "sending"])
  ]);
  const [posts, search] = [isOn(product, "posts"), isOn(product, "website", "mobile")];
  const making: NavNode[] = [
    { label: "Create", items: [
      { label: "Formats", icon: "formats", href: `${socials}/formats`, also: `${socials}/remix` }, { label: "Drafts", icon: "draft", href: `${socials}/drafts`, count: drafts.length },
      { label: "Taste", icon: "heart", href: `${socials}/taste` }, { label: "Assets", icon: "image", href: `${socials}/assets` },
    ] },
    { label: "Publish", items: [
      { label: "Queue", icon: "queue", href: `${socials}/queue`, count: new Set(queued.map((p) => p.groupId)).size },
      { label: "Calendar", icon: "calendar", href: `${socials}/calendar` }, { label: "Sent", icon: "send", href: `${socials}/sent` },
    ] },
  ];
  const areas: NavNode[] = [
    ...(posts ? [{ label: "Socials", href: socials, items: making }] : []),
    // There is no overview behind Growth, so the folder only opens and closes.
    ...(search ? [{ label: "Growth", items: [{ label: "Search", icon: "search" as const, href: `${home}/growth/search` }] }] : []),
    ...(isOn(product, "development") ? [{ label: "Development", icon: "code" as const, href: `${home}/development` }] : []),
    ...(isOn(product, "revenue") ? [{ label: "Revenue", icon: "dollar" as const, href: `${home}/revenue` }] : []),
  ];
  return {
    name: product.name, href: home, icon: product.icon, areas,
  };
}

export async function AppNav({ children }: { children: ReactNode }) {
  await connection();
  const products = await Promise.all((await listProducts()).map(toNav));
  return <AppShell products={products} newProduct={<NewProduct />}>{children}</AppShell>;
}
