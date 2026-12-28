import "server-only";
import { appStoreId, tagStoreLinksInParts } from "@/lib/store-link";
import type { PostPart, Product } from "@/lib/types";
import { getSetting } from "./db/products";

/** This product's own Apple App ID from App Store listing cache or siteUrl. Never guesses. */
export async function ownAppIdFor(product: Pick<Product, "id" | "siteUrl">): Promise<string | null> {
  const saved = await getSetting(`search:${product.id}:listing`);
  if (saved) {
    try {
      const parsed = JSON.parse(saved) as { data?: { appId?: string } };
      if (parsed.data?.appId) return parsed.data.appId;
    } catch { /* Ignore unreadable cache and fall back to siteUrl. */ }
  }
  return product.siteUrl ? appStoreId(product.siteUrl) : null;
}

/** Tags this product's own App Store links inside a draft's parts. No-op when `appleCampaign` is unset. */
export async function tagPartsForProduct(
  parts: PostPart[],
  product: Pick<Product, "id" | "siteUrl" | "appleCampaign">,
  meta: { channel?: string | null; formatName?: string | null; language?: string | null },
): Promise<PostPart[]> {
  if (!product.appleCampaign) return parts;
  const ownAppId = await ownAppIdFor(product);
  if (!ownAppId) return parts;
  return tagStoreLinksInParts(parts, { provider: product.appleCampaign, ownAppId, ...meta });
}
