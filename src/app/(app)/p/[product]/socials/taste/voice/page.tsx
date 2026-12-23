import { Suspense } from "react";
import { PageLoading } from "@/components/shared";
import { VoiceScreen } from "@/features/memory";

export default function VoicePage({ params }: { params: Promise<{ product: string }> }) {
  return <Suspense fallback={<PageLoading />}><VoiceScreen params={params} /></Suspense>;
}
