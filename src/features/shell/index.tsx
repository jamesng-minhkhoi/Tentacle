import { connection } from "next/server";
import type { ReactNode } from "react";
import { AppShell, type NavArea, type NavProduct } from "@/components/shared";
import { mediaUrl } from "@/components/ui";
import { NewProduct } from "@/features/products";
import type { Area, Product } from "@/lib/types";
import { getAsset } from "@/server/db/create";
import { listDrafts, listPosts } from "@/server/db/posts";
import { listProducts } from "@/server/db/products";

const areaLabels: Record<Area, string> = { growth: "Growth", development: "Development", revenue: "Revenue" };

async function toNav(product: Product): Promise<NavProduct> {
  const home = `/p/${product.slug}`;
  const growth = `${home}/growth`;
  const [drafts, queued, icon] = await Promise.all([
    listDrafts(product.id), listPosts(product.id, ["scheduled", "sending"]), product.iconAssetId ? getAsset(product.iconAssetId) : null,
  ]);
  const pages: NavArea["pages"] = [
    { items: [{ label: "Overview", href: growth, exact: true }] },
    { label: "Create", items: [
      { label: "Formats", href: `${growth}/formats`, also: `${growth}/remix` }, { label: "Drafts", href: `${growth}/drafts`, count: drafts.length },
      { label: "Taste", href: `${growth}/taste` }, { label: "Assets", href: `${growth}/assets` },
    ] },
    { label: "Publish", items: [
      { label: "Queue", href: `${growth}/queue`, count: new Set(queued.map((p) => p.groupId)).size },
      { label: "Calendar", href: `${growth}/calendar` }, { label: "Sent", href: `${growth}/sent` },
    ] },
  ];
  return {
    name: product.name, href: home, iconSrc: icon?.file ? mediaUrl(icon.file) : undefined,
    areas: product.areas.map((area) => ({ label: areaLabels[area], href: `${home}/${area}`, pages: area === "growth" ? pages : undefined })),
  };
}

export async function AppNav({ children }: { children: ReactNode }) {
  await connection();
  const products = await Promise.all((await listProducts()).map(toNav));
  return <AppShell products={products} newProduct={<NewProduct />}>{children}</AppShell>;
}
