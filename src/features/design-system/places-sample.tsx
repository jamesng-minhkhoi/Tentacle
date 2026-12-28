"use client";
import { useState } from "react";
import { AddPlaceDialog, FitsDialog, PromoDetail, PromoFrame, PromoMore, PromoName, PromoOthers, PromoPost, PromoSkipList, PromoSplit, PromoTable, PromoTile } from "@/components/shared";
import { Button, Stack, toast } from "@/components/ui";

const say = (what: string) => () => toast.show(what);
const product = { id: "a", name: "Demo app", icon: null };
const row = { id: "one", name: "A launch site", meta: "Launch site · Easy", icon: "launch" as const, cells: ["todo" as const] };
const option = [{ value: "web", label: "Web" }, { value: "ios", label: "iOS" }];

/** The Places pieces, with sample content. */
export function PlacesSample() {
  const [fits, setFits] = useState(false);
  return (
    <Stack gap={6}>
      <PromoFrame views={[{ label: "Best first", href: "/design-system", current: true }]} search="" onSearch={() => undefined} searchLabel="Search places"
        filters={[]} legend action={<AddPlaceDialog kinds={[{ value: "directory", label: "Directory" }]} regions={[{ value: "global", label: "Worldwide" }]}
          costs={[{ value: "unknown", label: "Cost not known" }]} products={[product]} onAdd={async () => null} />}>
        <PromoTable products={[product]} rows={[row]} onOpen={say("Open")} onCell={say("Cell")} onProduct={say("What fits")} />
        <PromoMore onClick={say("More")} />
      </PromoFrame>
      <PromoSkipList rows={[{ id: "s", name: "A closed site", url: null, reason: "It shut down." }]} />
      <PromoTile icon="directory" />
      <PromoName row={row} />
      <PromoSplit rows={[row]} current="one" onOpen={say("Open")}>
        <PromoDetail icon="launch" name="A launch site" meta="Launch site · Easy" facts={[["Getting in", "A free account."]]} href="/design-system" onClose={say("Close")} />
        <PromoPost product={product} state="todo" text="" postedOn={null} link="" result="" writing={false} onText={say("Saved")} onWrite={say("Write")}
          onCopy={say("Copied")} onState={say("Status")} onRemove={say("Removed")} onField={async () => null} />
        <PromoOthers rows={[{ product, status: "Not on the list", listed: false, fits: true }]} onPick={say("Pick")} onAdd={say("Add")} />
      </PromoSplit>
      <Button onClick={() => setFits(true)}>What fits</Button>
      {fits && <FitsDialog product="Demo app" options={option} chosen={["web"]} onSave={() => setFits(false)} onClose={() => setFits(false)} />}
    </Stack>
  );
}
