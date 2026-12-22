import { Suspense, type ReactNode } from "react";
import { AppNav } from "@/features/shell";
import { AppShellLoading } from "@/components/shared";

export default function AppLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<AppShellLoading />}><AppNav>{children}</AppNav></Suspense>;
}
