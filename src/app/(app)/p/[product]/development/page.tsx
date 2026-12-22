import { Suspense } from "react";
import { PageLoading } from "@/components/shared";
import { DevelopmentOverview } from "@/features/development";
import { productPage } from "@/features/products";

type Props = { params: Promise<{ product: string }>; searchParams: Promise<{ days?: string | string[] }> };

async function Content({ params, searchParams }: Props) {
  const product = await productPage(params);
  return <DevelopmentOverview product={product} days={(await searchParams).days} />;
}

export default function DevelopmentPage(props: Props) {
  return <Suspense fallback={<PageLoading />}><Content {...props} /></Suspense>;
}
