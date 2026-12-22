import { connection } from "next/server";
import { Suspense } from "react";
import { PageLoading } from "@/components/shared";
import { Home } from "@/features/home";

type Props = { searchParams: Promise<{ weeks?: string | string[] }> };

async function Content({ searchParams }: Props) {
  await connection();
  return <Home weeks={(await searchParams).weeks} />;
}

export default function HomePage(props: Props) {
  return <Suspense fallback={<PageLoading />}><Content {...props} /></Suspense>;
}
