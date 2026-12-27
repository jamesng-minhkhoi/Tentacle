import { headers } from "next/headers";
import { Page, PageHeader, SettingsList, SettingsPanel } from "@/components/shared";
import { cameThrough } from "@/server/access";
import { getConnection } from "@/server/connections";
import { listChannels, listProducts } from "@/server/db/products";
import { polarConnection } from "@/server/polar-sales";
import { hasGoogleClient } from "@/server/search";
import { BufferPanel } from "./buffer-panel";
import { GoogleClientPanel } from "./google-client-panel";
import { channelName } from "./labels";
import { PolarPanel } from "./polar-panel";
import { ThisDevicePanel } from "./this-device-panel";

/** Only what every product shares. */
export async function SharedSettings({ open }: { open?: string }) {
  const [buffer, channels, products, client, polar, requestHeaders] = await Promise.all([
    getConnection(), listChannels(), listProducts(), hasGoogleClient(), polarConnection(), headers(),
  ]);
  const remote = cameThrough(requestHeaders);
  const accounts = channels.map((c) => ({ id: c.id, name: channelName(c), service: c.service, disconnected: c.disconnected, owner: products.find((p) => p.id === c.productId)?.name ?? null }));
  return (
    <Page roomy>
      <PageHeader title="Settings" description="Shared by every product" />
      <SettingsList openAt={open}>
        <BufferPanel state={buffer.state} problem={buffer.error} accounts={accounts} />
        <PolarPanel state={polar?.state ?? null} problem={polar?.problem ?? null} />
        <GoogleClientPanel added={client} />
        <SettingsPanel icon="sparkles" title="Writing" description="Claude Code, on your own subscription. If it stops working, open Claude Code in Terminal and sign in again" />
        {remote && <ThisDevicePanel />}
      </SettingsList>
    </Page>
  );
}
