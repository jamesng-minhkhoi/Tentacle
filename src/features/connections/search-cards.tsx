"use client";
import { useState, useTransition, type ReactNode } from "react";
import { ConnectionCard, KeysForm, StatusChip, type KeyField } from "@/components/shared";
import { Button, Link, Stack, Text, toast } from "@/components/ui";
import type { Result } from "@/lib/types";
import type { SourceState } from "@/server/search";
import { sourceLabels } from "./labels";

type Connect = (productId: string, values: Record<string, string>) => Promise<Result<void>>;
type Source = { state: SourceState; problem: string | null } | null;
type Sources = { apple: Source; cloudflare: (NonNullable<Source> & { deployed: boolean }) | null };

/** The boxes stay folded until they are needed, so Settings stays short. */
function SourceCard({ name, productId, productName, description, source, reads, fields, help, onConnect }: {
  name: string; productId: string; productName: string; description: string; source: Source; reads?: string; fields: KeyField[]; help: ReactNode; onConnect: Connect;
}) {
  const [saving, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [rejected, setRejected] = useState<string | null>(null);
  const save = (values: Record<string, string>) => new Promise<boolean>((done) => {
    setRejected(null);
    start(async () => {
      const result = await onConnect(productId, values).catch(() => ({ ok: false as const, error: "Couldn't reach Tentacle. Check that it is still running." }));
      done(result.ok);
      if (!result.ok) return setRejected(result.error);
      setOpen(false);
      toast.success(`${name} connected`, `${productName}'s Search now shows its numbers`);
    });
  });
  const problem = rejected ?? source?.problem ?? null;
  return (
    <ConnectionCard title={`${name} for ${productName}`} description={description} status={<StatusChip object="connection" state={saving ? "checking" : source ? sourceLabels[source.state] : "not connected"} />}>
      {open ? <>
        <Text variant="small" tone="secondary">{help}</Text>
        <KeysForm fields={fields} stored={source !== null} saving={saving} error={saving ? null : problem} onSave={save} />
      </> : (
        <Stack gap={4} align="start">
          {(problem ?? reads) && <Text variant="small" tone={problem ? "danger" : "secondary"}>{problem ?? reads}</Text>}
          <Button onClick={() => setOpen(true)}>{source ? "Replace key" : "Set up"}</Button>
        </Stack>
      )}
    </ConnectionCard>
  );
}

export function SearchCards({ productId, productName, sources, onApple, onCloudflare }: { productId: string; productName: string; sources: Sources; onApple: Connect; onCloudflare: Connect }) {
  const shared = { productId, productName };
  return (
    <>
      <SourceCard {...shared} name="App Store" description="Installs, new reviews and keywords" source={sources.apple} onConnect={onApple}
        reads={sources.apple ? "Stored in your macOS Keychain" : undefined}
        fields={[
          { name: "issuer", label: "Issuer ID", hint: "Above the list of keys" }, { name: "keyId", label: "Key ID" }, { name: "vendor", label: "Vendor number", hint: "In Payments and Financial Reports, top left" },
          { name: "key", label: "Private key", secret: true, hint: "Everything inside the .p8 file. Apple lets you download it once" },
        ]}
        help={<>In <Link href="https://appstoreconnect.apple.com/access/integrations/api" external>App Store Connect</Link>, open Users and Access, then Integrations, and add a team key. It needs to read sales, reviews and app information. Tentacle only reads.</>} />
      <SourceCard {...shared} name="Cloudflare" description="When the website was last deployed. Vercel deploys need no key" source={sources.cloudflare} onConnect={onCloudflare}
        reads={sources.cloudflare ? `${sources.cloudflare.deployed ? "" : "The website isn't deployed on Cloudflare yet. "}Stored in your macOS Keychain` : undefined}
        fields={[{ name: "account", label: "Account ID" }, { name: "token", label: "API token", secret: true }]}
        help={<>In <Link href="https://dash.cloudflare.com/profile/api-tokens" external>Cloudflare</Link>, create a custom token with one permission: Account, Workers Scripts, Read. The account ID is on the Workers overview page.</>} />
    </>
  );
}
