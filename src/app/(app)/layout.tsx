import { Suspense, type ReactNode } from "react";
import { AppNav } from "@/features/shell";
import { AppShell } from "@/components/shared";

export default function AppLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<AppShell products={[]} loading>{null}</AppShell>}><AppNav>{children}</AppNav></Suspense>;
}
