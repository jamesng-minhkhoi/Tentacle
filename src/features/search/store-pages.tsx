import { ChartEmpty, ChartPanel, StorePageTable } from "@/components/shared";
import { compareStorePages, type StorePagesData } from "@/lib/store-page";
import { storePageSummary } from "./summary";

export function StorePages({ languages, saved, hasApp }: { languages: string[]; saved: StorePagesData | null; hasApp: boolean }) {
  if (!hasApp) {
    return (
      <ChartPanel title="Store page by language" note="Name, description and screenshots on the App Store">
        <ChartEmpty>No App Store listing found for this product yet.</ChartEmpty>
      </ChartPanel>
    );
  }
  if (!saved) {
    return (
      <ChartPanel title="Store page by language" note="Name, description and screenshots on the App Store">
        <ChartEmpty>Checking the App Store pages in the background.</ChartEmpty>
      </ChartPanel>
    );
  }
  const rows = compareStorePages(languages, saved);
  return (
    <ChartPanel title="Store page by language" note={storePageSummary(rows)}>
      <StorePageTable rows={rows} />
    </ChartPanel>
  );
}
