"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ErrorState, LearnedPanel, Page, PageHeader, RemixLayout, VariantsLoading } from "@/components/shared";
import { IconButton } from "@/components/ui";
import { begin } from "./actions";

/** Turns "remix this format" into a saved session, then moves to its own address so a reload keeps every pick. */
export function RemixStart({ productId, slug, productName, formatId, assetId }: { productId: string; slug: string; productName: string; formatId: string; assetId: string | null }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  const start = useCallback(async () => {
    const result = await begin(productId, formatId, assetId).catch(() => null);
    if (result?.ok) router.replace(`/p/${slug}/socials/remix?session=${result.data.id}`);
    else setError(result?.error ?? "Tentacle didn't answer. Check that it's still running.");
  }, [assetId, formatId, productId, router, slug]);

  useEffect(() => {
    // Waits a tick so an effect that is set up twice only starts one remix.
    const timer = setTimeout(start, 0);
    return () => clearTimeout(timer);
  }, [start]);

  return (
    <Page>
      <PageHeader title="Remix" description={productName} actions={<IconButton icon="close" label="Close" variant="soft" onClick={() => router.push(`/p/${slug}/socials/formats`)} />} />
      {error ? <ErrorState title="Couldn’t start this remix" description={error} onRetry={async () => { setError(null); await start(); }} /> : (
        <RemixLayout question="Getting ready" aside={<LearnedPanel title={`Learning about ${productName}`} />}><VariantsLoading label="Getting ready" /></RemixLayout>
      )}
    </Page>
  );
}
