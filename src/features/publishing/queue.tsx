import { EmptyState, FreeSlot, Page, PageBody, PageHeader, QueueDay, QueueList, QueueRow, StatusChip } from "@/components/shared";
import { languageName, productLanguages } from "@/lib/languages";
import { settingsOf } from "@/lib/modules";
import { partsOf } from "@/lib/thread";
import type { Channel } from "@/lib/types";
import { dayTitle, formatTime, formatWhen } from "@/lib/when";
import { listAssets } from "@/server/db/create";
import { listPosts } from "@/server/db/posts";
import { Composer } from "./composer";
import { loadComposer, toComposerChannel } from "./composer-data";
import { failureText, groupPosts, queueDays, type PostGroup } from "./groups";
import { BufferNotes, describe, loadScreen, QueueActions, SyncOnOpen, type ScreenProps } from "./load";
import { LastChecked, RetryButton } from "./sync-on-open";

function Row({ group, href, zone, now, channels }: { group: PostGroup; href: string; zone: string; now: number; channels: Channel[] }) {
  const failed = group.state === "failed";
  const missed = failed && group.at !== null ? `was due ${formatWhen(group.at, now, zone)}` : null;
  return (
    <QueueRow at={group.at === null ? "Now" : formatTime(group.at, zone)} href={`${href}?post=${group.id}`} media={group.first.media[0]} text={group.first.caption} parts={partsOf(group.first).length} title={group.title}
      detail={[group.first.formatName, group.first.language && languageName(group.first.language), group.channels, missed].filter(Boolean).join(" · ")} problem={failed ? failureText(group, channels) : undefined}
      status={<StatusChip object="post" state={group.state === "failed" || group.state === "sending" ? group.state : "scheduled"} />}
      action={failed && !group.id.startsWith("buffer-") && <RetryButton ids={group.posts.filter((p) => p.state === "failed").map((p) => p.id)} />} />
  );
}

export async function QueueScreen(props: ScreenProps) {
  const { product, channels, buffer, zone, now, home, syncedAt } = await loadScreen(props);
  const [posts, assets, query] = await Promise.all([
    listPosts(product.id, ["scheduled", "sending", "failed"]), listAssets(product.id), props.searchParams,
  ]);
  const composer = await loadComposer(query, product, channels, assets);
  const href = `${home}/queue`;
  const groups = groupPosts(posts, channels);
  const failed = groups.filter((g) => g.state === "failed");
  const undated = groups.filter((g) => g.state !== "failed" && g.at === null);
  const days = queueDays(groups.filter((g) => g.state !== "failed"), channels, now, zone);
  const row = (group: PostGroup) => <Row key={group.id} group={group} href={href} zone={zone} now={now} channels={channels} />;

  return (
    <Page>
      <PageHeader title="Queue" description={describe(product)} actions={<QueueActions home={home} />} />
      <PageBody width="reading">
        <QueueList>
          <BufferNotes buffer={buffer} channels={channels} waiting={posts.filter((p) => p.state !== "failed")} now={now} zone={zone} slug={product.slug} />
          {failed.length > 0 && <QueueDay name="Didn’t go out">{failed.map(row)}</QueueDay>}
          {undated.length > 0 && <QueueDay name="Going out now">{undated.map(row)}</QueueDay>}
          {days.map(([key, items]) => (
            <QueueDay key={key} {...dayTitle(key, now, zone)}>
              {items.map(({ at, group }) => (group ? row(group) : <FreeSlot key={at} at={formatTime(at, zone)} href={`${href}?compose=new&at=${at}`} />))}
            </QueueDay>
          ))}
          {!groups.length && !days.length && <EmptyState title="Nothing in the queue" muted="yet" description="Posts you add show up here by day." />}
          {buffer.state !== "not-connected" && <LastChecked checkedAt={syncedAt ?? buffer.checkedAt} now={now} zone={zone} />}
        </QueueList>
      </PageBody>
      <SyncOnOpen shownAt={syncedAt} />
      {composer && <Composer key={`${composer.mode} ${composer.id}`} data={composer} channels={channels.map(toComposerChannel)} productId={product.id} productName={product.name} productLanguages={productLanguages(product)} assets={assets} link={product.siteUrl} backHref={href} accountsHref={settingsOf(product.slug, "Accounts")} zone={zone} now={now} />}
    </Page>
  );
}
