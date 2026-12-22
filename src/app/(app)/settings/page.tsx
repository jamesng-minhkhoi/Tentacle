import { connection } from "next/server";
import { Suspense } from "react";
import { PageLoading } from "@/components/shared";
import { Connections } from "@/features/connections";

async function Content() {
  await connection();
  return <Connections />;
}

export default function SettingsPage() {
  return <Suspense fallback={<PageLoading />}><Content /></Suspense>;
}
