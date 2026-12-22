import { Suspense } from "react";
import { PageLoading } from "@/components/shared";
import { AreaPage } from "@/features/products";

export default function DevelopmentPage({ params }: { params: Promise<{ product: string }> }) {
  return <Suspense fallback={<PageLoading />}><AreaPage params={params} area="development" /></Suspense>;
}
