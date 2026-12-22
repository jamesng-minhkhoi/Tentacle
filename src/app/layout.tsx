import type { Metadata } from "next";
import { RootDocument } from "@/components/shared";

export const metadata: Metadata = { title: "Tentacle", description: "One place to run every product I own." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <RootDocument>{children}</RootDocument>;
}
