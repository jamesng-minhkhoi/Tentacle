import { Suspense } from "react";
import { PageLoading } from "@/components/shared";
import { productPage } from "@/features/products";
import { ProductSettings } from "@/features/settings";

type Props = { params: Promise<{ product: string }>; searchParams: Promise<{ open?: string | string[] }> };

async function Content({ params, searchParams }: Props) {
  const product = await productPage(params);
  const { open } = await searchParams;
  return <ProductSettings key={`${product.id} ${String(open)}`} product={product} open={typeof open === "string" ? open : undefined} />;
}

export default function ProductSettingsPage(props: Props) {
  return <Suspense fallback={<PageLoading />}><Content {...props} /></Suspense>;
}
