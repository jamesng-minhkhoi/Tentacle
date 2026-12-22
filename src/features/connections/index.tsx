import { ConnectionCard, ConnectionList, Page, PageHeader } from "@/components/shared";
import { Text } from "@/components/ui";
import { getConnection } from "@/server/connections";
import { listChannels, listProducts } from "@/server/db/products";
import { BufferCard } from "./buffer-card";
import { Channels } from "./channels";

export async function Connections() {
  const [connection, channels, products] = await Promise.all([getConnection(), listChannels(), listProducts()]);
  return (
    <Page roomy>
      <PageHeader title="Connections" description="Settings" />
      <ConnectionList>
        <BufferCard state={connection.state} problem={connection.error} />
        {connection.state !== "not-connected" && <Channels channels={channels} products={products.map(({ id, name }) => ({ id, name }))} />}
        <ConnectionCard title="Writing" description="Claude Code, on your own subscription">
          <Text variant="small" tone="secondary">
            Tentacle writes with the Claude Code app on this Mac. It uses your subscription, never a paid API key. If writing stops working, open Claude Code in Terminal and sign in again.
          </Text>
        </ConnectionCard>
      </ConnectionList>
    </Page>
  );
}
