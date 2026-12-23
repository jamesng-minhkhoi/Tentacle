import { Page, PageHeader, WeekBar, WeekDay, WeekGrid, WeekPost } from "@/components/shared";
import { withParam } from "@/lib/address";
import { settingsOf } from "@/lib/modules";
import { addDays, dayKey, dayNumber, formatTime, isDayKey, weekday, weekOf, weekTitle } from "@/lib/when";
import { listPosts } from "@/server/db/posts";
import { Composer } from "./composer";
import { loadComposer, toComposerChannel } from "./composer-data";
import { groupPosts, type PostGroup } from "./groups";
import { BufferNotes, describe, loadScreen, QueueActions, SyncOnOpen, type ScreenProps } from "./load";

/** Sent posts open where they were published; the rest open here. */
function linkTo(group: PostGroup, here: string) {
  if (group.state !== "published") return { href: withParam(here, "post", group.id) };
  const url = group.posts.find((p) => p.url)?.url;
  return url ? { href: url, external: true } : {};
}

export async function CalendarScreen(props: ScreenProps) {
  const { product, channels, buffer, zone, now, home, syncedAt } = await loadScreen(props);
  const query = await props.searchParams;
  const { week } = query;
  const [composer, posts] = await Promise.all([loadComposer(query, product, channels), listPosts(product.id, ["scheduled", "sending", "published", "failed"])]);
  const today = dayKey(now, zone);
  const days = weekOf(typeof week === "string" && isDayKey(week) ? week : today);
  const groups = groupPosts(posts, channels, { apart: true }).sort((a, b) => (a.at ?? now) - (b.at ?? now));
  const status = (key: string) => (key === today ? "today" as const : key < today ? "past" as const : "next" as const);
  const href = (key: string) => `${home}/calendar?week=${key}`;
  const here = href(days[0]);

  return (
    <Page>
      <PageHeader title="Queue" description={describe(product)} actions={<QueueActions home={home} from={here} />} />
      <WeekBar title={weekTitle(days)} previousHref={href(addDays(days[0], -7))} nextHref={href(addDays(days[0], 7))} />
      <BufferNotes buffer={buffer} channels={channels} now={now} zone={zone} slug={product.slug} />
      <WeekGrid>
        {days.map((key) => (
          <WeekDay key={key} name={weekday(key)} day={dayNumber(key)} when={status(key)}>
            {groups.filter((g) => dayKey(g.at ?? now, zone) === key).map((g) => (
              <WeekPost key={`${g.id} ${g.state}`} {...linkTo(g, here)} media={g.first.media[0]} text={g.first.caption} title={g.title}
                at={g.at === null ? "Now" : formatTime(g.at, zone)} past={g.at !== null && g.at < now} failed={g.state === "failed"} />
            ))}
          </WeekDay>
        ))}
      </WeekGrid>
      <SyncOnOpen shownAt={syncedAt} />
      {composer && <Composer key={`${composer.mode} ${composer.id}`} data={composer} channels={channels.map(toComposerChannel)} productId={product.id} backHref={here} accountsHref={settingsOf(product.slug, "Accounts")} zone={zone} now={now} />}
    </Page>
  );
}
