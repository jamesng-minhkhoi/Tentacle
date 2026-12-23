import { Suspense, type ReactNode } from "react";
import { EmptyState, Page, PageHeader, PageLoading } from "@/components/shared";
import { Button } from "@/components/ui";
import { isOn, modules, settingsOf } from "@/lib/modules";
import type { Module } from "@/lib/types";
import { productPage } from "./area-page";

type Props = { params: Promise<{ product: string }>; /** Any one of these is enough. */ needs: Module[]; children: ReactNode };

async function Gate({ params, needs, children }: Props) {
  const product = await productPage(params);
  if (isOn(product, ...needs)) return children;
  const names = needs.map((m) => modules[m].name).join(" and ");
  const plural = needs.length > 1 || names.endsWith("s");
  return (
    <Page>
      <PageHeader title={needs.length > 1 ? "Search" : names} description={product.name} />
      <EmptyState title={`${names} ${plural ? "are" : "is"} off`} muted={`for ${product.name}`} description="Keys and data are kept. The switch is in this product's settings." action={<Button variant="primary" href={settingsOf(product.slug)}>Open settings</Button>} />
    </Page>
  );
}

/** Stands in front of a module's screens, for an old link or a tab that was left open. */
export function ModuleGate(props: Props) {
  return <Suspense fallback={<PageLoading />}><Gate {...props} /></Suspense>;
}
