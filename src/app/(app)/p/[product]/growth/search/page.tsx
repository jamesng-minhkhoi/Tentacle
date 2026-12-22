import { Suspense } from "react";
import { PageLoading } from "@/components/shared";
import { productPage } from "@/features/products";
import { SearchOverview } from "@/features/search";

type Props = { params: Promise<{ product: string }>; searchParams: Promise<{ days?: string | string[] }> };

async function Content({ params, searchParams }: Props) {
  const product = await productPage(params);
  return <SearchOverview product={product} days={(await searchParams).days} />;
}

export default function SearchPage(props: Props) {
  return <Suspense fallback={<PageLoading />}><Content {...props} /></Suspense>;
}
