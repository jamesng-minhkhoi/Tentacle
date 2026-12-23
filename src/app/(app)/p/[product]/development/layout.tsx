import type { ReactNode } from "react";
import { ModuleGate } from "@/features/products";

export default function DevelopmentLayout({ params, children }: { params: Promise<{ product: string }>; children: ReactNode }) {
  return <ModuleGate params={params} needs={["development"]}>{children}</ModuleGate>;
}
