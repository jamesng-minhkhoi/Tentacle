import { Suspense } from "react";
import { PageLoading } from "@/components/shared";
import { KnowledgeScreen } from "@/features/knowledge";

export default function KnowledgePage({ params }: { params: Promise<{ product: string }> }) {
  return <Suspense fallback={<PageLoading />}><KnowledgeScreen params={params} /></Suspense>;
}
