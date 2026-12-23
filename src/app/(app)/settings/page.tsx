import { connection } from "next/server";
import { Suspense } from "react";
import { PageLoading } from "@/components/shared";
import { SharedSettings } from "@/features/settings";

type Props = { searchParams: Promise<{ open?: string | string[] }> };

async function Content({ searchParams }: Props) {
  await connection();
  const { open } = await searchParams;
  return <SharedSettings key={String(open)} open={typeof open === "string" ? open : undefined} />;
}

export default function SettingsPage(props: Props) {
  return <Suspense fallback={<PageLoading />}><Content {...props} /></Suspense>;
}
