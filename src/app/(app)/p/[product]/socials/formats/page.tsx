import { Suspense } from "react";
import { PageLoading } from "@/components/shared";
import { FormatsScreen } from "@/features/formats";

type Props = { params: Promise<{ product: string }> };

export default function FormatsPage(props: Props) {
  return <Suspense fallback={<PageLoading />}><FormatsScreen {...props} /></Suspense>;
}
