import { Suspense } from "react";
import { PageLoading } from "@/components/shared";
import { CalendarScreen } from "@/features/publishing";

export default function CalendarPage(props: { params: Promise<{ product: string }>; searchParams: Promise<Record<string, string | string[] | undefined>>; }) {
  return <Suspense fallback={<PageLoading />}><CalendarScreen {...props} /></Suspense>;
}
