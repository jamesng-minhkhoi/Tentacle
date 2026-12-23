"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppGroup, AppList, AppPlace, AppsCard, AppSearch, AppsLayout, Page, PageHeader, RemixLayout, StepTrail, type AppResult, type ShownApp } from "@/components/shared";
import { Button, IconButton, Inline, Pill, Stack, Text, TextButton, toast } from "@/components/ui";
import { appsNeeded, maxAppLine, nextLine, places, tiles, type FourApps } from "@/lib/four-apps";
import type { MemoryItem, Product } from "@/lib/types";
import { addApp, keepApps, writeAppsPost } from "./apps-actions";
import { Learning } from "./learning";
import { useAppSearch } from "./use-app-search";
import { safely } from "./use-remix";

const placeNames = { 2: "2nd", 3: "3rd", 4: "4th" };
type Props = { product: Pick<Product, "id" | "slug" | "name" | "icon">; format: { id: string; name: string }; saved: FourApps; known: MemoryItem | null };

/** Three apps the owner really uses, and their own among them. */
export function AppsView({ product, format, saved, known }: Props) {
  const router = useRouter();
  const search = useAppSearch();
  const [apps, setApps] = useState(saved);
  const [adding, setAdding] = useState(false);
  const [making, setMaking] = useState(false);
  const { picks, place, line } = apps;
  const full = picks.length === appsNeeded;

  const change = (next: FourApps) => {
    setApps(next);
    void safely(keepApps(product.id, next)).then((r) => { if (!r.ok) toast.error("Couldn't save your apps", r.error); });
  };
  const add = async (app: AppResult) => {
    if (adding) return;
    if (picks.some((p) => p.id === app.id)) return toast.error(`${app.name} is already in`);
    setAdding(true);
    const result = await safely(addApp(app));
    setAdding(false);
    if (!result.ok) return toast.error(`Couldn't add ${app.name}`, result.error);
    search.setWords("");
    change({ ...apps, picks: [...picks, result.data] });
  };
  const make = async () => {
    setMaking(true);
    const result = await safely(writeAppsPost(product.id, format.id, apps));
    if (result.ok) return router.push(`/p/${product.slug}/socials/queue?draft=${result.data}`);
    setMaking(false);
    toast.error("Couldn't make this post", result.error);
  };

  const own: ShownApp = { name: product.name, own: product.icon };
  const shown = tiles<ShownApp>(picks, own, place);
  const length = Array.from(line.trim()).length;
  const note = full ? "You have three. Remove one to add another." : search.problem;

  return (
    <Page>
      <PageHeader title="Remix" description={`${format.name} · ${product.name}`} actions={<IconButton icon="close" label="Close" variant="soft" onClick={() => router.push(`/p/${product.slug}/socials/formats`)} />} />
      <StepTrail steps={[{ label: "Apps and line", state: "current" }, { label: "New post", state: "todo" }]} />
      <RemixLayout question="Which three apps do you use every day?" aside={<Learning productId={product.id} productName={product.name} step="story" known={known} learned={[]} disabled={making} onChange={() => Promise.resolve(true)} />}>
        <AppsLayout card={(
          <Stack gap={2}>
            <AppsCard line={line} apps={shown} maxLength={maxAppLine} disabled={!full} onLine={(text) => setApps({ ...apps, line: text })} />
            <Text variant="small" tone="secondary">{full ? `A suggestion you can edit. ${length} characters, no link.` : "Tentacle never picks apps for you."}</Text>
          </Stack>
        )}>
          <AppGroup title="Three apps you use" note={`${picks.length} of ${appsNeeded}`}>
            <AppSearch value={search.words} results={search.results} busy={search.busy || adding} note={note} onChange={search.setWords} onPick={(app) => void add(app)} />
            <AppList apps={picks} needed={appsNeeded} onRemove={(id) => change({ ...apps, picks: picks.filter((p) => p.id !== id) })} />
          </AppGroup>
          <AppGroup title="Your product" note="Never first">
            <AppPlace name={product.name} icon={product.icon}>
              {places.map((p) => <Pill key={p} tone="canvas" pressed={p === place} onClick={() => change({ ...apps, place: p })}>{placeNames[p]}</Pill>)}
            </AppPlace>
          </AppGroup>
          <Inline gap={3}>
            <Button variant="primary" loading={making} disabled={!full || !length} onClick={make}>Use this line</Button>
            {full ? <TextButton disabled={making} onClick={() => change({ ...apps, line: nextLine(line) })}>Try another line</TextButton> : <Text variant="small" tone="secondary">Pick 3 apps first</Text>}
          </Inline>
        </AppsLayout>
      </RemixLayout>
    </Page>
  );
}
