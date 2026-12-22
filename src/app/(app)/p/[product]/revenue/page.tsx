import { Suspense } from "react";
import { PageLoading } from "@/components/shared";
import { AreaPage } from "@/features/products";

export default function RevenuePage({ params }: { params: Promise<{ product: string }> }) {
  return <Suspense fallback={<PageLoading />}><AreaPage params={params} area="revenue" /></Suspense>;
}
