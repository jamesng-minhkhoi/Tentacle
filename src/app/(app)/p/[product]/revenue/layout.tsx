import type { ReactNode } from "react";
import { ModuleGate } from "@/features/products";

export default function RevenueLayout({ params, children }: { params: Promise<{ product: string }>; children: ReactNode }) {
  return <ModuleGate params={params} needs={["revenue"]}>{children}</ModuleGate>;
}
