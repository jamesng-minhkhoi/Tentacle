import { Suspense } from "react";
import { PageLoading } from "@/components/shared";
import { PlacesScreen, type Params } from "@/features/places";

export default function PlacesPage({ searchParams }: { searchParams: Promise<Params> }) {
  return <Suspense fallback={<PageLoading />}><PlacesScreen searchParams={searchParams} /></Suspense>;
}
