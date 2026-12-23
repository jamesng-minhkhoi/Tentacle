"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ErrorState, FormatPreview, Page, PageHeader, RemixLayout, SteerField, StepTrail, VariantCard, VariantRow, VariantsLoading } from "@/components/shared";
import { Button, IconButton, Inline, Text, toast } from "@/components/ui";
import { maxSteering, roundNames } from "@/lib/remix-rules";
import type { MemoryItem, RemixRoundName, RemixSession } from "@/lib/types";
import { finish } from "./actions";
import { Learning } from "./learning";
import { safely, useRemix } from "./use-remix";

const labels = ["Direction", "Hook", "Look"];
const things = ["directions", "hooks", "looks"];
const placeholders = ["None of these? Say what you’re going for", "None of these? “more casual”, “mention revenue”", "None of these? “use my screenshot”, “no picture”"];
const questions = (product: string) => [`Which one feels most like ${product}?`, "Same direction. Which hook would you say?", "Last one. Which look?"];

function Writing({ view }: { view: number }) {
  return (
    <>
      <VariantsLoading label={`Writing 3 ${things[view]}`} />
      <Text variant="small" tone="secondary">This takes 10 to 40 seconds. Your picks are saved, so you can leave and come back.</Text>
    </>
  );
}

function Round({ remix, locked }: { remix: ReturnType<typeof useRemix>; locked: boolean }) {
  const { session, view, failure } = remix;
  const round = session.rounds[view];
  const failed = failure?.round === view ? failure : null;
  return (
    <>
      {round && (
        <VariantRow>
          {round.variants.map((v) => (
            <VariantCard key={v.id} name={v.name} why={v.why} picked={v.id === round.pickedId} disabled={locked} onPick={() => remix.choose(view, v.id)}>
              <FormatPreview size="variant" text={v.text} media={v.media?.[0]} whole={v.look?.startsWith("card")} />
            </VariantCard>
          ))}
        </VariantRow>
      )}
      {failed && <ErrorState title={`Couldn’t write 3 ${things[view]}`} description={failed.message} onRetry={() => remix.writeRound(view, failed.steering)} />}
      {!round && !failed && <Inline><Button variant="primary" disabled={locked} onClick={() => remix.writeRound(view, null)}>{`Show me 3 ${things[view]}`}</Button></Inline>}
      {round && <SteerField key={`${view}-${round.variants[0].id}`} placeholder={placeholders[view]} maxLength={maxSteering} disabled={locked} onSend={(words) => remix.writeRound(view, words)} />}
    </>
  );
}

type Props = { initial: RemixSession; writing: RemixRoundName | null; known: MemoryItem | null; slug: string; productName: string; formatName: string };

export function RemixView({ initial, writing, known, slug, productName, formatName }: Props) {
  const router = useRouter();
  const remix = useRemix(initial, writing);
  const { session, view, busy } = remix;
  const [finishing, setFinishing] = useState(false);
  const round = session.rounds[view];
  const isWriting = busy === "writing";
  const locked = Boolean(busy) || finishing;
  const ready = view === roundNames.length - 1 && Boolean(round?.pickedId) && !isWriting;

  const addToQueue = async () => {
    setFinishing(true);
    const result = await safely(finish(session.id));
    setFinishing(false);
    if (result.ok) router.push(`/p/${slug}/socials/queue?draft=${result.data}`);
    else toast.error("Couldn't save this post", result.error);
  };

  const steps = labels.map((label, i) => ({
    label,
    state: i === view ? "current" as const : session.rounds[i]?.pickedId ? "done" as const : "todo" as const,
    onOpen: i !== view && session.rounds[i] && !locked ? () => remix.setView(i) : undefined,
  }));

  return (
    <Page>
      <PageHeader title="Remix" description={`${formatName} · ${productName}`} actions={(
        <>
          {ready && <Button variant="primary" loading={finishing} disabled={locked} onClick={addToQueue}>Add to queue</Button>}
          <IconButton icon="close" label="Close" variant="soft" onClick={() => router.push(`/p/${slug}/socials/formats`)} />
        </>
      )} />
      <StepTrail steps={steps} />
      <RemixLayout question={isWriting ? `Writing 3 ${things[view]} for ${productName}` : questions(productName)[view]}
        aside={<Learning productId={session.productId} productName={productName} round={view} known={known} learned={session.learned} disabled={locked} onChange={remix.changeLearned} />}>
        {isWriting ? <Writing view={view} /> : <Round remix={remix} locked={locked} />}
      </RemixLayout>
    </Page>
  );
}
