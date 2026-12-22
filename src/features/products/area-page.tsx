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

const areas = {
  development: { title: "Development", text: "Commits, checks and deploys will show up here once they can be connected." },
  revenue: { title: "Revenue", text: "MRR, paying users and costs will show up here once they can be connected." },
};

export async function AreaPage({ params, area }: { params: Promise<{ product: string }>; area: keyof typeof areas }) {
  const product = await productPage(params);
  const { title, text } = areas[area];
  return (
    <Page>
      <PageHeader title={title} description={product.name} />
      <ChartPanel title="Not connected yet"><ChartEmpty>{text}</ChartEmpty></ChartPanel>
    </Page>
  );
}
