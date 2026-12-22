import { Suspense } from "react";
import { PageLoading } from "@/components/shared";
import { SentScreen } from "@/features/publishing";

export default function SentPage(props: { params: Promise<{ product: string }>; }) {
  return <Suspense fallback={<PageLoading />}><SentScreen {...props} /></Suspense>;
}
