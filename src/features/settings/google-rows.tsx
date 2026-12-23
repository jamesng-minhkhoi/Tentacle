"use client";
import { KeysForm, SettingsRow, StatusChip } from "@/components/shared";
import { Button, Inline, Link, Text } from "@/components/ui";
import type { Result } from "@/lib/types";
import type { SourceState } from "@/server/search";
import { clientRow, keychain, sourceLabels } from "./labels";
import { useSave } from "./use-save";

type Source = { state: SourceState; problem: string | null; property: string | null; play: boolean; /** The address changed, and the new one is being looked up. */ reading: boolean } | null;
/** `ready`: the shared client ID and secret were added. */
type Props = { productId: string; ready: boolean; source: Source; problem: string | null; /** Answers with the address of Google's page. */ onSignIn: (productId: string, bucket: string | null) => Promise<Result<string>> };

const useSignIn = ({ productId, onSignIn }: Props) => useSave((bucket: string | null) => onSignIn(productId, bucket), (page) => window.location.assign(page));

const ClientFirst = () => (
  <Text variant="small" tone="secondary">Google sign-in needs a client ID and secret. You add them once for every product: <Link href={`/settings?open=${encodeURIComponent(clientRow)}`}>open Settings</Link>.</Text>
);

const chipOf = (saving: boolean, source: Source, on: boolean) => (saving || source?.reading ? "checking" : on && source ? sourceLabels[source.state] : "not connected");
const problemOf = (saving: boolean, error: string | null, problem: string | null, source: Source, on: boolean) => (saving ? null : error ?? problem ?? (on && source ? source.problem : null));
const valueOf = (source: Source, on: boolean, normal: string) => (on && source?.state === "offline" ? "Still showing the last numbers" : normal);

function SearchSignIn({ reads, site, saving, onSignIn }: { reads: string | null; site: string; saving: boolean; onSignIn: () => void }) {
  return (
    <>
      <Text variant="small" tone="secondary">{reads ? `Reads ${reads}. ${keychain}.` : `Sign in with the Google account that owns ${site}. Tentacle only asks to view.`}</Text>
      <Inline><Button icon="google" loading={saving} onClick={onSignIn}>{reads ? "Sign in again" : "Sign in with Google"}</Button></Inline>
    </>
  );
}

export function GoogleSearchRow(props: Props & { site: string | null }) {
  const { source, ready, site, problem } = props;
  const { saving, error, save } = useSignIn(props);
  const reads = source?.property?.replace("sc-domain:", "") ?? null;
  const wrong = problemOf(saving, error, problem, source, true);
  return (
    <SettingsRow icon="google" name="Google Search" value={valueOf(source, reads !== null, reads ? `Reads ${reads}` : "Clicks and rankings")} status={<StatusChip object="connection" state={chipOf(saving, source, reads !== null)} />}>
      {wrong && <Text variant="small" tone="danger">{wrong}</Text>}
      {!ready && <ClientFirst />}
      {ready && !site && <Text variant="small" tone="secondary">Add the website&apos;s address above first, so Tentacle knows which one to read.</Text>}
      {ready && site && <SearchSignIn reads={reads} site={site} saving={saving} onSignIn={() => void save(null)} />}
    </SettingsRow>
  );
}

export function GooglePlayRow(props: Props & { bucket: string | null }) {
  const { source, ready, bucket, problem } = props;
  const { saving, error, save } = useSignIn(props);
  const on = source?.play === true;
  const wrong = problemOf(saving, error, problem, source, on);
  return (
    <SettingsRow icon="google-play" name="Google Play" value={valueOf(source, on, "Installs")} status={<StatusChip object="connection" state={chipOf(saving, source, on)} />}>
      {ready ? <>
        <Text variant="small" tone="secondary">Uses the same Google sign-in as the website. In <Link href="https://play.google.com/console" external>Play Console</Link>, open Download reports, then Statistics, and copy the bucket&apos;s address. Tentacle only asks to view.</Text>
        <KeysForm fields={[{ name: "bucket", label: "Google Play bucket", hint: bucket ? `Now ${bucket}` : "Starts with pubsite" }]} action="Sign in with Google" stored={bucket !== null} saving={saving} error={wrong} onSave={({ bucket: typed }) => save(typed)} />
      </> : <ClientFirst />}
    </SettingsRow>
  );
}
