import { Suspense } from "react";
import { PageLoading } from "@/components/shared";
import { QueueScreen } from "@/features/publishing";

export default function QueuePage(props: { params: Promise<{ product: string }>; searchParams: Promise<Record<string, string | string[] | undefined>>; }) {
  return <Suspense fallback={<PageLoading />}><QueueScreen {...props} /></Suspense>;
}
