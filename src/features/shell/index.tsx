import { connection } from "next/server";
import type { ReactNode } from "react";
import { AppShell, type NavNode, type NavProduct } from "@/components/shared";
import { mediaUrl } from "@/components/ui";
import { NewProduct } from "@/features/products";
import { isOn } from "@/lib/modules";
import type { Product } from "@/lib/types";
import { getAsset } from "@/server/db/create";
import { listDrafts, listPosts } from "@/server/db/posts";
import { listProducts } from "@/server/db/products";

async function toNav(product: Product): Promise<NavProduct> {
  const home = `/p/${product.slug}`;
  const growth = `${home}/growth`;
  const [drafts, queued, icon] = await Promise.all([
    listDrafts(product.id), listPosts(product.id, ["scheduled", "sending"]), product.iconAssetId ? getAsset(product.iconAssetId) : null,
  ]);
  const [posts, search] = [isOn(product, "posts"), isOn(product, "website", "mobile")];
  const create: NavNode[] = [
    { label: "Create", items: [
      { label: "Formats", icon: "formats", href: `${growth}/formats`, also: `${growth}/remix` }, { label: "Drafts", icon: "draft", href: `${growth}/drafts`, count: drafts.length },
      { label: "Taste", icon: "heart", href: `${growth}/taste` }, { label: "Assets", icon: "image", href: `${growth}/assets` },
    ] },
    { label: "Publish", items: [
      { label: "Queue", icon: "queue", href: `${growth}/queue`, count: new Set(queued.map((p) => p.groupId)).size },
      { label: "Calendar", icon: "calendar", href: `${growth}/calendar` }, { label: "Sent", icon: "send", href: `${growth}/sent` },
    ] },
  ];
  const growing: NavNode[] = [...(posts ? create : []), ...(search ? [{ label: "Search", icon: "search" as const, href: `${growth}/search` }] : [])];
  const areas: NavNode[] = [
    // Without posts there is no overview behind it, so the folder only opens and closes.
    ...(growing.length ? [{ label: "Growth", href: posts ? growth : undefined, items: growing }] : []),
    ...(isOn(product, "development") ? [{ label: "Development", icon: "code" as const, href: `${home}/development` }] : []),
    ...(isOn(product, "revenue") ? [{ label: "Revenue", icon: "dollar" as const, href: `${home}/revenue` }] : []),
    { label: "Settings", icon: "settings", href: `${home}/settings` },
  ];
  return {
    name: product.name, href: home, iconSrc: icon?.file ? mediaUrl(icon.file) : undefined, areas,
  };
}

export async function AppNav({ children }: { children: ReactNode }) {
  await connection();
  const products = await Promise.all((await listProducts()).map(toNav));
  return <AppShell products={products} newProduct={<NewProduct />}>{children}</AppShell>;
}
