import { Suspense } from "react";
import { PageLoading } from "@/components/shared";
import { AssetsScreen } from "@/features/assets";

export default function AssetsPage({ params }: { params: Promise<{ product: string }> }) {
  return <Suspense fallback={<PageLoading />}><AssetsScreen params={params} /></Suspense>;
}
