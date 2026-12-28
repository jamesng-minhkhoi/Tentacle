import { homedir } from "node:os";
import { Page, PageHeader, SettingsList, SettingsPanel } from "@/components/shared";
import { setRemoved } from "@/features/products";
import { saveRevenueKey } from "@/features/revenue";
import { FreshSearch, saveAppleKey, saveCloudflareKey, signInGoogle } from "@/features/search";
import { isOn } from "@/lib/modules";
import { repoName } from "@/lib/repo";
import { host } from "@/lib/search";
import type { Channel, Module, Product } from "@/lib/types";
import { getConnection } from "@/server/connections";
import { listPosts } from "@/server/db/posts";
import { listChannels, listProducts } from "@/server/db/products";
import { findIcons } from "@/server/icons";
import { polarChoices, polarConnection } from "@/server/polar-sales";
import { savedRevenue } from "@/server/revenue";
import { hasGoogleClient, searchSources } from "@/server/search";
import { AccountsRow } from "./accounts-row";
import { DetailRow } from "./detail-row";
import { GooglePlayRow, GoogleSearchRow } from "./google-rows";
import { IconRow } from "./icon-row";
import { AppStoreRow, CloudflareRow, RevenueCatRow } from "./key-rows";
import { channelName } from "./labels";
import { ModulePanel } from "./module-panel";
import { PolarRow } from "./polar-row";
import { RemoveProduct } from "./remove-product";

const tilde = (path: string) => (path.startsWith(`${homedir()}/`) ? `~${path.slice(homedir().length)}` : path);

/** A channel whose product was removed is free again. */
const accountsFor = (product: Product, channels: Channel[], products: Product[]) => channels
  .filter((c) => c.productId === product.id || !products.some((p) => p.id === c.productId))
  .map((c) => ({ id: c.id, name: channelName(c), service: c.service, disconnected: c.disconnected, mine: c.productId === product.id }));

/** Everything that belongs to one product. What every product shares is on the other Settings. */
export async function ProductSettings({ product, open }: { product: Product; open?: string }) {
  const { id, name } = product;
  const [buffer, channels, products, sources, client, revenue, queued, icons, polar, choices] = await Promise.all([
    getConnection(), listChannels(), listProducts(), searchSources(id), hasGoogleClient(), savedRevenue(id), listPosts(id, ["scheduled", "sending"]), findIcons(product.folderPath), polarConnection(), polarChoices(id),
  ]);
  const shared = { productId: id, productName: name };
  const google = { productId: id, ready: client, source: sources.google, onSignIn: signInGoogle };
  const website = isOn(product, "website");
  const panel = (module: Module) => ({ ...shared, module, on: isOn(product, module) });
  return (
    <Page roomy>
      <PageHeader title="Settings" trail={[{ label: name, href: `/p/${product.slug}` }, { label: "Settings" }]} />
      {sources.reading && <FreshSearch key={`${product.siteUrl} ${product.folderPath}`} productId={id} />}
      <SettingsList openAt={open}>
        <SettingsPanel>
          <IconRow productId={id} name={name} icon={product.icon} found={icons} />
          <DetailRow productId={id} detail="name" icon="name" name="Name" value={name} maxLength={60} />
          <DetailRow productId={id} detail="folderPath" icon="folder" name="Folder" value={tilde(product.folderPath)} hint="Tentacle reads this folder to learn about the product." />
        </SettingsPanel>
        <ModulePanel {...panel("posts")}>
          <AccountsRow {...shared} buffer={buffer.state !== "not-connected"} accounts={accountsFor(product, channels, products)} />
        </ModulePanel>
        <ModulePanel {...panel("website")}>
          <DetailRow productId={id} detail="siteUrl" icon="link" name="Address" value={product.siteUrl ?? ""} shown={product.siteUrl ? host(product.siteUrl) : undefined} placeholder="example.com" />
          <GoogleSearchRow {...google} problem={sources.signInProblem} site={product.siteUrl && host(product.siteUrl)} />
          <CloudflareRow {...shared} source={sources.cloudflare} deployed={sources.cloudflare?.deployed ?? false} onConnect={saveCloudflareKey} />
        </ModulePanel>
        <ModulePanel {...panel("mobile")}>
          <AppStoreRow {...shared} source={sources.apple} onConnect={saveAppleKey} />
          <DetailRow productId={id} detail="appleCampaign" icon="tag" name="App Store provider number" value={product.appleCampaign ?? ""} placeholder="123456" maxLength={15}
            hint="In App Store Connect, open App Analytics → Campaigns and copy the pt= number. Tentacle uses it to tag your App Store links by channel, format and language." />
          <GooglePlayRow {...google} problem={website ? null : sources.signInProblem} bucket={sources.bucket} />
        </ModulePanel>
        <ModulePanel {...panel("development")}>
          <DetailRow productId={id} detail="repoUrl" icon="github" name="GitHub repo" value={product.repoUrl ?? ""} shown={repoName(product.repoUrl) ?? undefined} placeholder="github.com/me/app" />
        </ModulePanel>
        <ModulePanel {...panel("revenue")}>
          <RevenueCatRow {...shared} source={revenue} project={revenue?.data.project ?? null} onConnect={saveRevenueKey} />
          <PolarRow {...shared} state={polar?.state ?? null} choices={choices} />
        </ModulePanel>
        <RemoveProduct id={id} name={name} home={`/p/${product.slug}`} queued={queued.length > 0} onRemove={setRemoved} />
      </SettingsList>
    </Page>
  );
}
