import { Suspense } from "react";
import { PageLoading } from "@/components/shared";
import { productPage } from "@/features/products";
import { RevenueOverview } from "@/features/revenue";

type Props = { params: Promise<{ product: string }>; searchParams: Promise<{ month?: string | string[] }> };

async function Content({ params, searchParams }: Props) {
  const product = await productPage(params);
  return <RevenueOverview product={product} month={(await searchParams).month} />;
}

export default function RevenuePage(props: Props) {
  return <Suspense fallback={<PageLoading />}><Content {...props} /></Suspense>;
}
