"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BlankText, ErrorState, FormatPreview, LanguagePicker, Page, PageHeader, PickedLanguageNote, PictureLanguageNotice, RemixLayout, SteerField, StepTrail, VariantCard, VariantRow, VariantsLoading, WordsCard } from "@/components/shared";
import { Button, IconButton, Inline, Text, toast } from "@/components/ui";
import { pickAssetVersion, swapMediaForLanguage } from "@/lib/asset-versions";
import { blanksIn, fillBlanks } from "@/lib/blanks";
import type { ChannelName } from "@/lib/channels";
import type { MakerNumber } from "@/lib/maker-numbers";
import { asksStory, maxSteering } from "@/lib/remix-rules";
import type { Asset, FormatType, MemoryItem, RemixRound, RemixRoundName, RemixSession } from "@/lib/types";
import { finish } from "./actions";
import { FirstLineStep } from "./first-line-step";
import { Learning } from "./learning";
import { StoryStep } from "./story-step";
import { hasStep, roundOf, safely, stepsFor, useRemix, type Remix, type Step } from "./use-remix";

const labels: Record<Step, string> = { story: "Your story", direction: "Direction", hook: "First line", look: "Add a picture (optional)" };
const things: Record<RemixRoundName, string> = { direction: "directions", hook: "first lines", look: "pictures" };
const placeholders = { direction: "None of these? Say what you’re going for", hook: "None of these? “more casual”, “shorter”", look: "None of these? “use my screenshot”" };

function questionFor(step: Step, product: string, withNumber: boolean) {
  if (step === "story") return withNumber ? "Which number is the story about?" : "What are you stuck on this week?";
  return { direction: `Which one feels most like ${product}?`, hook: "Which first line sounds like you?", look: "Want a picture with it?" }[step];
}

function Writing({ step }: { step: RemixRoundName }) {
  return (
    <>
      <VariantsLoading label={`Writing 3 ${things[step]}`} pictures={step === "look"} />
      <Text variant="small" tone="secondary">This takes 10 to 40 seconds. Your picks are saved, so you can leave and come back.</Text>
    </>
  );
}

/** Explains the blue words, and where a stated fact came from. */
function Legend({ round, facts, sources }: { round: RemixRound; facts: RemixSession["brief"]["facts"]; sources: Record<string, string> }) {
  const blanks = blanksIn(...round.variants.flatMap((v) => [v.text, ...(v.more ?? [])])).length > 0;
  const said = facts.map((f) => ({ ...f, source: sources[f.from] })).filter((f) => f.source);
  if (!blanks && !said.length) return null;
  return (
    <Text variant="small" tone="secondary">
      {blanks && <BlankText text="[Blue blanks] are for you to fill in. " />}
      {said.map((f) => `“${f.words}” comes ${f.source}.`).join(" ")}
    </Text>
  );
}

function Options({ remix, step, round, sources, locked, assets, language }: {
  remix: Remix; step: "direction" | "look"; round: RemixRound; sources: Record<string, string>; locked: boolean;
  assets: Asset[]; language: string;
}) {
  const { answers, facts } = remix.session.brief;
  const pickedVariant = step === "look" ? round.variants.find((v) => v.id === round.pickedId) : null;
  const swapped = pickedVariant?.media?.length ? swapMediaForLanguage(pickedVariant.media, assets, language) : null;
  const exactPicked = Boolean(step === "look" && pickedVariant?.media?.length && !swapped?.missing.length && pickedVariant.media.some((m) => pickAssetVersion(assets, m.file, language)?.exact));
  return (
    <>
      <VariantRow>
        {round.variants.map((v) => {
          const media = step === "look" && v.media?.length ? swapMediaForLanguage(v.media, assets, language).media[0] : v.media?.[0];
          return (
            <VariantCard key={v.id} name={v.name} why={v.why} picked={v.id === round.pickedId} disabled={locked} onPick={() => void remix.choose(step, v.id)}>
              {step === "direction" ? <WordsCard parts={[v.text, ...(v.more ?? [])]} /> : <FormatPreview text={fillBlanks(v.text, answers)} media={media} whole={v.look?.startsWith("card")} />}
            </VariantCard>
          );
        })}
      </VariantRow>
      {exactPicked && <PickedLanguageNote language={language} />}
      {swapped?.missing.map((item) => (
        <PictureLanguageNotice key={item.file} targetLanguage={language} usingLanguage={item.usingLanguage}
          onAddVersion={() => toast.show("Open the post to add a version", "Click Open the post or Use words only below.")} />
      ))}
      <SteerField key={round.variants[0].id} placeholder={placeholders[step]} maxLength={maxSteering} disabled={locked} onSend={(words) => void remix.writeRound(step, words)} />
      {step === "direction" && <Legend round={round} facts={facts} sources={sources} />}
    </>
  );
}

type Finishing = "words" | "picture" | null;

/** A picture is optional, so the words can leave without waiting for one. */
function Finish({ remix, finishing, onFinish }: { remix: Remix; finishing: Finishing; onFinish: (wordsOnly: boolean) => void }) {
  const picked = roundOf(remix.session, "look")?.pickedId;
  return (
    <Inline gap={3}>
      <Button variant="primary" loading={finishing === "picture"} disabled={Boolean(remix.busy ?? finishing) || !picked} onClick={() => onFinish(false)}>Open the post</Button>
      <Button variant="quiet" loading={finishing === "words"} disabled={remix.busy === "saving" || Boolean(finishing)} onClick={() => onFinish(true)}>Use words only</Button>
    </Inline>
  );
}

function Round({ remix, step, sources, locked, assets, language }: {
  remix: Remix; step: RemixRoundName; sources: Record<string, string>; locked: boolean; assets: Asset[]; language: string;
}) {
  const [skipped, setSkipped] = useState<string[]>([]);
  const round = roundOf(remix.session, step);
  const failed = remix.failure?.round === step ? remix.failure : null;
  if (remix.busy === "writing") return <Writing step={step} />;
  return (
    <>
      {round && (step === "hook" ? <FirstLineStep remix={remix} round={round} skipped={skipped} onSkip={setSkipped} /> : <Options remix={remix} step={step} round={round} sources={sources} locked={locked} assets={assets} language={language} />)}
      {failed && <ErrorState title={`Couldn’t write 3 ${things[step]}`} description={failed.message} onRetry={() => remix.writeRound(step, failed.steering)} />}
    </>
  );
}

type Props = {
  initial: RemixSession; writing: RemixRoundName | null; known: MemoryItem | null; /** Where each saved fact came from, by its words. */ sources: Record<string, string>;
  numbers: MakerNumber[]; productLanguages: string[]; defaultLanguage: string; assets: Asset[];
  slug: string; productName: string; channel: ChannelName; formatName: string; formatType: FormatType | null;
};

export function RemixView({ initial, writing, known, sources, numbers, productLanguages, defaultLanguage, assets, slug, productName, channel, formatName, formatType }: Props) {
  const router = useRouter();
  const storyFirst = formatType !== null && asksStory(formatType);
  const remix = useRemix(initial, writing, storyFirst);
  const { session, view, busy } = remix;
  const { story } = session.brief;
  const language = session.brief.language ?? defaultLanguage;
  const [knownLanguages, setKnownLanguages] = useState(productLanguages);
  const [withNumber, setWithNumber] = useState(story ? story.number !== null : numbers.length > 0);
  const [finishing, setFinishing] = useState<Finishing>(null);
  const locked = Boolean(busy ?? finishing);

  const pickLanguage = (code: string) => {
    if (!knownLanguages.includes(code)) setKnownLanguages((list) => [...list, code]);
    void remix.setLanguage(code);
  };

  const openPost = async (wordsOnly: boolean) => {
    setFinishing(wordsOnly ? "words" : "picture");
    const result = await safely(finish(session.id, wordsOnly));
    if (result.ok) return router.push(`/p/${slug}/socials/queue?draft=${result.data}`);
    setFinishing(null);
    toast.error("Couldn't open this post", result.error);
  };

  const all = stepsFor(storyFirst);
  const steps = all.map((step, i) => ({
    label: labels[step],
    state: step === view ? "current" as const : i < all.indexOf(view) ? "done" as const : "todo" as const,
    onOpen: step !== view && hasStep(session, step) && !locked ? () => remix.setView(step) : undefined,
  }));

  return (
    <Page>
      <PageHeader title="Remix" description={`${formatName} · ${productName}`} actions={
        <Inline gap={2}>
          <LanguagePicker value={language} productLanguages={knownLanguages} productName={productName} disabled={locked} onChange={pickLanguage} />
          <IconButton icon="close" label="Close" variant="soft" onClick={() => router.push(`/p/${slug}/socials/formats`)} />
        </Inline>
      } />
      <StepTrail steps={steps} />
      <RemixLayout question={busy === "writing" && view !== "story" ? `Writing 3 ${things[view]} for ${productName}` : questionFor(view, productName, withNumber)}
        aside={<Learning productId={session.productId} productName={productName} channel={channel} step={view} known={known} learned={session.learned} disabled={locked} onChange={remix.changeLearned} />}>
        {view === "story" ? <StoryStep story={story} numbers={numbers} withNumber={withNumber} busy={locked} onNumber={setWithNumber} onTell={(told) => void remix.tellStory(told)} />
          : <Round key={view} remix={remix} step={view} sources={sources} locked={locked} assets={assets} language={language} />}
        {view === "look" && <Finish remix={remix} finishing={finishing} onFinish={(wordsOnly) => void openPost(wordsOnly)} />}
      </RemixLayout>
    </Page>
  );
}
