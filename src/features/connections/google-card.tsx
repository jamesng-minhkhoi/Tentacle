"use client";
import { useState, useTransition } from "react";
import { ConnectionCard, KeysForm, StatusChip } from "@/components/shared";
import { Button, Inline, Link, Stack, Text } from "@/components/ui";
import type { Result } from "@/lib/types";
import type { SourceState } from "@/server/search";
import { sourceLabels } from "./labels";

type Source = { state: SourceState; problem: string | null; property: string | null } | null;
const fields = [
  { name: "client", label: "Client ID", hint: "Ends in .apps.googleusercontent.com" },
  { name: "bucket", label: "Google Play bucket", optional: true, hint: "In Play Console, Download reports, Statistics. Starts with pubsite" },
  { name: "secret", label: "Client secret", secret: true },
];

function Folded({ ready, connected, problem, reads, leaving, onSignIn, onOpen }: { ready: boolean; connected: boolean; problem: string | null; reads: string | null; leaving: boolean; onSignIn: () => void; onOpen: () => void }) {
  return (
    <Stack gap={4} align="start">
      {(problem ?? reads) && <Text variant="small" tone={problem ? "danger" : "secondary"}>{problem ?? reads}</Text>}
      {ready
        ? <Inline gap={2}><Button loading={leaving} onClick={onSignIn}>{connected ? "Sign in again" : "Sign in with Google"}</Button><Button variant="quiet" disabled={leaving} onClick={onOpen}>Change client</Button></Inline>
        : <Button onClick={onOpen}>Set up</Button>}
    </Stack>
  );
}

/** The client is typed once. After that, connecting is one button that opens Google's own page. */
export function GoogleCard({ productId, productName, source, signIn, onSignIn }: {
  productId: string; productName: string; source: Source; signIn: { ready: boolean; problem: string | null };
  /** Answers with the address of Google's page. */
  onSignIn: (productId: string, values: Record<string, string> | null) => Promise<Result<string>>;
}) {
  const [leaving, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const go = (values: Record<string, string> | null) => new Promise<boolean>((done) => {
    setRefused(null);
    start(async () => {
      const result = await onSignIn(productId, values).catch(() => ({ ok: false as const, error: "Couldn't reach Tentacle. Check that it is still running." }));
      done(result.ok);
      if (result.ok) window.location.assign(result.data);
      else setRefused(result.error);
    });
  });
  const problem = refused ?? signIn.problem ?? source?.problem ?? null;
  const reads = source?.property ? `Reads ${source.property.replace("sc-domain:", "")}. Stored in your macOS Keychain` : null;
  return (
    <ConnectionCard title={`Google for ${productName}`} description="Search Console clicks, and Google Play installs" status={<StatusChip object="connection" state={source ? sourceLabels[source.state] : "not connected"} />}>
      {open ? <>
        <Text variant="small" tone="secondary">In <Link href="https://console.cloud.google.com/auth/clients" external>Google Cloud</Link>, turn on the Search Console API and create a client of the type Desktop app. You do this once. Then sign in with the account that owns the website. Tentacle only asks to view.</Text>
        <KeysForm fields={fields} action="Sign in with Google" stored={signIn.ready} saving={leaving} error={leaving ? null : problem} onSave={go} />
      </> : (
        <Folded ready={signIn.ready} connected={source !== null} problem={problem} reads={reads} leaving={leaving} onSignIn={() => void go(null)} onOpen={() => setOpen(true)} />
      )}
    </ConnectionCard>
  );
}
