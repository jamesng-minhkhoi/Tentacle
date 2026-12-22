import { Suspense } from "react";
import { PageLoading } from "@/components/shared";
import { TasteScreen } from "@/features/memory";

export default function TastePage({ params }: { params: Promise<{ product: string }> }) {
  return <Suspense fallback={<PageLoading />}><TasteScreen params={params} /></Suspense>;
}
