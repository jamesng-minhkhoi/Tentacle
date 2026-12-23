import { Suspense } from "react";
import { PageLoading } from "@/components/shared";
import { DraftsScreen } from "@/features/publishing";

export default function DraftsPage(props: { params: Promise<{ product: string }>; }) {
  return <Suspense fallback={<PageLoading />}><DraftsScreen {...props} /></Suspense>;
}
