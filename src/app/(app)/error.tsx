"use client";
import { useEffect } from "react";
import { ErrorState, Page } from "@/components/shared";

export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <Page>
      <ErrorState title="This screen couldn't open" description="Your posts and settings are safe. Try again." onRetry={retry} />
    </Page>
  );
}
