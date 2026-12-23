"use client";
import type { ReactNode } from "react";
import { KeyForm, KeysForm, SettingsRow, StatusChip, useCloseRow, type KeyField } from "@/components/shared";
import { Link, Text, toast, type IconName } from "@/components/ui";
import type { Result } from "@/lib/types";
import type { RevenueState } from "@/server/revenue";
import type { SourceState } from "@/server/search";
import { keychain, sourceLabels } from "./labels";
import { useSave } from "./use-save";

type Source = { state: SourceState; problem: string | null } | null;
type Connect = (productId: string, values: Record<string, string>) => Promise<Result<void>>;
type Shared = { productId: string; productName: string; source: Source };

const valueOf = (source: Source, normal: string) => (source?.state === "offline" ? "Still showing the last numbers" : source?.state === "key-rejected" ? "Paste a new key" : normal);

function SourceRow({ icon, name, value, productId, productName, source, fields, help, onConnect }: Shared & { icon: IconName; name: string; value: string; fields: KeyField[]; help: ReactNode; onConnect: Connect }) {
  const close = useCloseRow();
  const { saving, error, save } = useSave((values: Record<string, string>) => onConnect(productId, values), () => {
    close();
    toast.success(`${name} connected`, `${productName}'s Search now shows its numbers`);
  });
  return (
    <SettingsRow icon={icon} name={name} value={valueOf(source, value)} status={<StatusChip object="connection" state={saving ? "checking" : source ? sourceLabels[source.state] : "not connected"} />}>
      <Text variant="small" tone="secondary">{help}{source && ` ${keychain}.`}</Text>
      <KeysForm fields={fields} stored={source !== null} saving={saving} error={saving ? null : error ?? source?.problem ?? null} onSave={save} />
    </SettingsRow>
  );
}

export const AppStoreRow = (props: Shared & { onConnect: Connect }) => (
  <SourceRow {...props} icon="app-store" name="App Store" value="Installs, reviews, keywords"
    fields={[
      { name: "issuer", label: "Issuer ID", hint: "Above the list of keys" }, { name: "keyId", label: "Key ID" }, { name: "vendor", label: "Vendor number", hint: "In Payments and Financial Reports, top left" },
      { name: "key", label: "Private key", secret: true, hint: "Everything inside the .p8 file. Apple lets you download it once" },
    ]}
    help={<>In <Link href="https://appstoreconnect.apple.com/access/integrations/api" external>App Store Connect</Link>, open Users and Access, then Integrations, and add a team key. It needs to read sales, reviews and app information. Tentacle only reads.</>} />
);

export const CloudflareRow = ({ deployed, ...props }: Shared & { deployed: boolean; onConnect: Connect }) => (
  <SourceRow {...props} icon="cloudflare" name="Cloudflare" value={props.source && !deployed ? "Not deployed there yet" : "Last deploy"}
    fields={[{ name: "account", label: "Account ID" }, { name: "token", label: "API token", secret: true }]}
    help={<>Shows when the website was last deployed. Vercel deploys need no key. In <Link href="https://dash.cloudflare.com/profile/api-tokens" external>Cloudflare</Link>, create a custom token with one permission: Account, Workers Scripts, Read. The account ID is on the Workers overview page.</>} />
);

/** A RevenueCat key opens one project, so each product has its own. */
export function RevenueCatRow({ productId, productName, source, project, onConnect }: Shared & { source: { state: RevenueState; problem: string | null } | null; project: string | null; onConnect: (productId: string, key: string) => Promise<Result<{ project: string }>> }) {
  const close = useCloseRow();
  const { saving, error, save } = useSave((key: string) => onConnect(productId, key), (found) => {
    close();
    toast.success("RevenueCat connected", `${productName} now shows ${found.project}'s revenue`);
  });
  return (
    <SettingsRow icon="card" name="RevenueCat" value={valueOf(source, project ? `Reads the project ${project}` : "MRR, paying users")} status={<StatusChip object="connection" state={saving ? "checking" : source ? sourceLabels[source.state] : "not connected"} />}>
      <KeyForm label="Secret key" stored={source !== null} saving={saving} error={saving ? null : error ?? source?.problem ?? null} onSave={save} />
      <Text variant="small" tone="secondary">
        In <Link href="https://app.revenuecat.com" external>RevenueCat</Link>, open this app&apos;s project, then API keys, and add a new secret key. Choose version V2 and allow only reading: overview metrics, charts and projects. {source ? `${keychain}.` : "Your key will be stored in your macOS Keychain."}
      </Text>
    </SettingsRow>
  );
}
