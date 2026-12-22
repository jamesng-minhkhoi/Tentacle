import { Suspense } from "react";
import { PageLoading } from "@/components/shared";
import { RevenueOverview } from "@/features/products";

export default function RevenuePage({ params }: { params: Promise<{ product: string }> }) {
  return <Suspense fallback={<PageLoading />}><RevenueOverview params={params} /></Suspense>;
}
