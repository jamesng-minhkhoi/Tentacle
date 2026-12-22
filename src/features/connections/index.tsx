import { ConnectionCard, ConnectionList, Page, PageHeader } from "@/components/shared";
import { Text } from "@/components/ui";
import { saveRevenueKey } from "@/features/revenue";
import { saveAppleKey, saveCloudflareKey, saveGoogleKey } from "@/features/search";
import { getConnection } from "@/server/connections";
import { listChannels, listProducts } from "@/server/db/products";
import { savedRevenue } from "@/server/revenue";
import { searchSources } from "@/server/search";
import { BufferCard } from "./buffer-card";
import { Channels } from "./channels";
import { RevenueCatCard } from "./revenuecat-card";
import { SearchCards } from "./search-cards";

export async function Connections() {
  const [connection, channels, products] = await Promise.all([getConnection(), listChannels(), listProducts()]);
  const [revenue, search] = await Promise.all([Promise.all(products.map((p) => savedRevenue(p.id))), Promise.all(products.map((p) => searchSources(p.id)))]);
  return (
    <Page roomy>
      <PageHeader title="Connections" description="Settings" />
      <ConnectionList>
        <BufferCard state={connection.state} problem={connection.error} />
        {connection.state !== "not-connected" && <Channels channels={channels} products={products.map(({ id, name }) => ({ id, name }))} />}
        {products.map(({ id, name }, i) => <RevenueCatCard key={id} productId={id} productName={name} state={revenue[i]?.state ?? null} problem={revenue[i]?.problem ?? null} project={revenue[i]?.data.project ?? null} onConnect={saveRevenueKey} />)}
        {products.map(({ id, name }, i) => <SearchCards key={id} productId={id} productName={name} sources={search[i]} onGoogle={saveGoogleKey} onApple={saveAppleKey} onCloudflare={saveCloudflareKey} />)}
        <ConnectionCard title="Writing" description="Claude Code, on your own subscription">
          <Text variant="small" tone="secondary">
            Tentacle writes with the Claude Code app on this Mac. It uses your subscription, never a paid API key. If writing stops working, open Claude Code in Terminal and sign in again.
          </Text>
        </ConnectionCard>
      </ConnectionList>
    </Page>
  );
}
