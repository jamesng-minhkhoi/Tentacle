import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ChartEmpty, ChartPanel, Page, PageHeader } from "@/components/shared";
import type { Product } from "@/lib/types";
import { getProductBySlug } from "@/server/db/products";

/** The product in the address, read at request time. */
export async function productPage(params: Promise<{ product: string }>): Promise<Product> {
  await connection();
  return await getProductBySlug((await params).product) ?? notFound();
}

export async function RevenueOverview({ params }: { params: Promise<{ product: string }> }) {
  const product = await productPage(params);
  return (
    <Page>
      <PageHeader title="Revenue" description={product.name} />
      <ChartPanel title="Not connected yet"><ChartEmpty>MRR, paying users and costs will show up here once they can be connected.</ChartEmpty></ChartPanel>
    </Page>
  );
}
