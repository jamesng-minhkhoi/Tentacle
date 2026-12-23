"use client";
import { useState } from "react";
import { AppShell, ConfirmDialog, ErrorState, Section, StaleNotice, type NavProduct } from "@/components/shared";
import { Button, Inline, Panel, Stack, Switch, Text, toast } from "@/components/ui";

const sampleProducts: NavProduct[] = [
  {
    name: "Tentacle",
    href: "/products/tentacle",
    areas: [
      { label: "Socials", href: "/products/tentacle/socials", items: [{ label: "Publish", items: [{ label: "Queue", icon: "queue" as const, href: "/products/tentacle/socials/queue", count: 3 }] }] },
      { label: "Revenue", href: "/products/tentacle/revenue" },
    ],
  },
];

export function AsyncAndShellStates() {
  const [failConfirm, setFailConfirm] = useState(true);
  const [staleVisible, setStaleVisible] = useState(true);
  const [shellMode, setShellMode] = useState<"loading" | "empty" | "loaded">("loading");

  const handleConfirm = async () => {
    await new Promise((resolve) => setTimeout(resolve, 900));
    if (failConfirm) throw new Error("Provider timed out. Nothing was discarded.");
    toast.success("Draft discarded");
  };

  const handleRetry = async () => {
    await new Promise((resolve) => setTimeout(resolve, 900));
    toast.show("Retry completed");
  };

  return (
    <Stack gap={12}>
      <Section title="Async dialogs, errors, and notices" description="Pending actions, error recovery, and smooth notice transitions.">
        <Stack gap={6}>
          <Inline gap={4}>
            <ConfirmDialog
              danger
              trigger={<Button variant="danger">Async confirm dialog</Button>}
              title="Discard this draft?"
              description="Toggle failure below to test staying open with an error notice."
              confirmLabel="Discard"
              onConfirm={handleConfirm}
            />
            <Switch label="Simulate confirm failure" checked={failConfirm} onCheckedChange={setFailConfirm} />
          </Inline>
          <ErrorState
            title="Couldn’t load revenue"
            description="Click Retry to see the async retrying spinner state."
            onRetry={handleRetry}
          />
          <Stack gap={3}>
            <Inline>
              <Button onClick={() => setStaleVisible((v) => !v)}>
                {staleVisible ? "Hide StaleNotice" : "Show StaleNotice"}
              </Button>
            </Inline>
            <StaleNotice visible={staleVisible} lastSynced="Dec 16, 09:00" />
          </Stack>
        </Stack>
      </Section>

      <Section title="AppShell product navigation" description="Switch between loading, empty products, and populated navigation.">
        <Stack gap={4}>
          <Inline gap={2}>
            <Button variant={shellMode === "loading" ? "primary" : "secondary"} onClick={() => setShellMode("loading")}>Products loading</Button>
            <Button variant={shellMode === "empty" ? "primary" : "secondary"} onClick={() => setShellMode("empty")}>No products</Button>
            <Button variant={shellMode === "loaded" ? "primary" : "secondary"} onClick={() => setShellMode("loaded")}>Populated</Button>
          </Inline>
          <Panel>
            <AppShell embedded loading={shellMode === "loading"} products={shellMode === "loaded" ? sampleProducts : []}>
              <Panel>
                <Text tone="secondary">Main content area inside AppShell.</Text>
              </Panel>
            </AppShell>
          </Panel>
        </Stack>
      </Section>
    </Stack>
  );
}

