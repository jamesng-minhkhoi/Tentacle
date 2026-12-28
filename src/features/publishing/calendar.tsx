import { MonthBar, MonthDay, MonthGrid, MonthPost, Page, PageHeader } from "@/components/shared";
import { withParam } from "@/lib/address";
import { productLanguages } from "@/lib/languages";
import { settingsOf } from "@/lib/modules";
import { addMonths, dayKey, dayNumber, formatDate, isMonthKey, monthDays, monthTitle, weekday } from "@/lib/when";
import { listAssets } from "@/server/db/create";
import { listPosts } from "@/server/db/posts";
import { Composer } from "./composer";
import { loadComposer, toComposerChannel } from "./composer-data";
import { groupPosts } from "./groups";
import { BufferNotes, describe, loadScreen, QueueActions, SyncOnOpen, type ScreenProps } from "./load";
import { monthPost, monthSummary, sentPost } from "./month";
import { loadResult } from "./result";
import { ResultDialog, SentDialog } from "./sent-dialog";

/** A month of posts: what went out with its views, and what is still to come. */
export async function CalendarScreen(props: ScreenProps) {
  const { product, channels, buffer, zone, now, home, syncedAt } = await loadScreen(props);
  const query = await props.searchParams;
  const [assets, posts] = await Promise.all([listAssets(product.id), listPosts(product.id, ["scheduled", "sending", "published", "failed"])]);
  const composer = await loadComposer(query, product, channels, assets);
  const today = dayKey(now, zone);
  const month = typeof query.month === "string" && isMonthKey(query.month) ? query.month : today.slice(0, 7);
  const days = monthDays(month);
  const groups = groupPosts(posts, channels, { apart: true }).sort((a, b) => (a.at ?? now) - (b.at ?? now));
  const status = (key: string) => (key === today ? "today" as const : key < today ? "past" as const : "next" as const);
  const href = (key: string) => `${home}/calendar?month=${key}`;
  const here = href(month);
  const opened = groups.find((g) => g.state === "published" && g.id === query.sent);
  const result = opened ? await loadResult(opened, { posts, channels, zone, now, home }) : null;

  return (
    <Page>
      <PageHeader title="Queue" description={describe(product)} actions={<QueueActions home={home} from={here} />} />
      <MonthBar title={monthTitle(month)} summary={monthSummary(groups, month, now, zone)} previousHref={href(addMonths(month, -1))} nextHref={href(addMonths(month, 1))} />
      <BufferNotes buffer={buffer} channels={channels} now={now} zone={zone} slug={product.slug} />
      <MonthGrid names={days.slice(0, 7).map(weekday)}>
        {days.map((key) => (
          <MonthDay key={key} day={dayNumber(key)} label={formatDate(key)} when={status(key)} outside={!key.startsWith(month)}>
            {groups.filter((g) => dayKey(g.at ?? now, zone) === key).map((g) => (
              <MonthPost key={`${g.id} ${g.state}`} href={withParam(here, g.state === "published" ? "sent" : "post", g.id)} media={g.first.media[0]} text={g.first.caption} {...monthPost(g, zone)} />
            ))}
          </MonthDay>
        ))}
      </MonthGrid>
      <SyncOnOpen shownAt={syncedAt} />
      {opened && result && <ResultDialog key={opened.id} {...result} backHref={here} />}
      {opened && !result && <SentDialog key={opened.id} {...sentPost(opened, channels, zone)} backHref={here} />}
      {composer && <Composer key={`${composer.mode} ${composer.id}`} data={composer} channels={channels.map(toComposerChannel)} productId={product.id} productName={product.name} productLanguages={productLanguages(product)} assets={assets} link={product.siteUrl} backHref={here} accountsHref={settingsOf(product.slug, "Accounts")} zone={zone} now={now} />}
    </Page>
  );
}
