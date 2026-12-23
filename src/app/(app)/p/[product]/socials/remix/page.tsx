import { Suspense } from "react";
import { PageLoading } from "@/components/shared";
import { RemixScreen } from "@/features/remix";

type Props = { params: Promise<{ product: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default function RemixPage(props: Props) {
  return <Suspense fallback={<PageLoading />}><RemixScreen {...props} /></Suspense>;
}
