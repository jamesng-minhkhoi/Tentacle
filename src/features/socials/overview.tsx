import {
  BarList, ChartEmpty, ChartPanel, ChartRows, Dashboard, DashboardRow, HeatGrid, LineChart, Page, PageHeader, PostRow, RangeMenu, TrendStat, type Bar,
} from "@/components/shared";
import { serviceLabel } from "@/lib/services";
import type { Channel, Post, Product } from "@/lib/types";
import { getActivity, type Activity } from "@/server/activity";
import { listProductChannels } from "@/server/db/products";
import { FreshNumbers } from "./fresh-numbers";
import {
  bestTimes, compact, dayKeys, dayLabel, enoughPosts, formatAdvice, plural, rankFormats, settledDays, timeAdvice, timeRows, toPieces, topPieces, viewsByDay, viewsByService, viewsIn, weekdays,
} from "./insights";
import { postTitle, readPeriod, statsFor } from "./summary";

const periods = [7, 30, 90];
const nothingSent = "Nothing sent yet. Numbers show up after your first post.";
const noViews = "Buffer hasn't reported views for these posts yet.";

const why = (posts: Post[]) => (posts.length ? noViews : nothingSent);

function ViewsPerDay({ activity, days }: { activity: Activity; days: number }) {
  const { now } = activity;
  const gained = viewsByDay(activity.posts, activity.snapshots, now);
  const keys = dayKeys(now, days);
  const known = viewsIn(activity.posts, gained, keys) !== null;
  const shown = known ? settledDays(activity.posts, gained, keys, now) : keys;
  return (
    <ChartPanel title="Views per day" note={`Last ${days} days, all channels`}>
      <LineChart unit="Views per day" initialWidth={542} empty={known ? undefined : why(activity.posts)} points={shown.map((k) => ({ label: dayLabel(k), value: gained.get(k) ?? 0 }))} />
    </ChartPanel>
  );
}

function ViewsByChannel({ activity, channels }: { activity: Activity; channels: Channel[] }) {
  const serviceOf = (id: string) => channels.find((c) => c.id === id)?.service ?? "other channels";
  const rows = viewsByService(activity.posts, activity.snapshots, dayKeys(activity.now, 7), activity.now, serviceOf);
  const bars: Bar[] = rows.map((r) => ({ label: serviceLabel(r.service), value: r.views, text: r.views === null ? "No views reported" : compact(r.views) }));
  return (
    <ChartPanel title="Views by channel" note="Last 7 days">
      {bars.length ? <BarList bars={bars} /> : <ChartEmpty>{nothingSent}</ChartEmpty>}
    </ChartPanel>
  );
}

function Formats({ posts }: { posts: Post[] }) {
  const ranked = rankFormats(toPieces(posts));
  const bars: Bar[] = ranked.slice(0, 4).map((f) => ({
    label: f.name, value: f.average, text: `${compact(f.average)} / post`, hint: f.posts < enoughPosts ? `only ${plural(f.posts, "post")}` : undefined,
    thumb: { media: f.media, text: f.caption },
  }));
  const empty = posts.some((p) => p.metrics.views !== undefined) ? "No views yet on posts made from a format." : why(posts);
  return (
    <ChartPanel title="Formats that work for you" note={bars.length ? formatAdvice(ranked) : "Average views per post"}>
      {bars.length ? <BarList bars={bars} /> : <ChartEmpty>{empty}</ChartEmpty>}
    </ChartPanel>
  );
}

function BestTime({ posts, channels }: { posts: Post[]; channels: Channel[] }) {
  const here = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const cells = bestTimes(posts, (id) => channels.find((c) => c.id === id)?.timezone ?? here);
  const known = cells.some((row) => row.some((c) => c.average !== null));
  const note = known ? timeAdvice(cells) : "Average views by day and hour";
  return (
    <ChartPanel title="Best time to post" note={known ? note : `${note}. ${posts.length ? "No views reported yet" : "Nothing sent yet"}`}>
      <HeatGrid columns={weekdays} rows={timeRows.map((r) => r.label)} summary={note} less="fewer views" more="more"
        cells={cells.map((row) => row.map((c) => ({ value: c.average, text: c.average === null ? "no posts" : `${compact(c.average)} views, ${plural(c.posts, "post")}` })))} />
    </ChartPanel>
  );
}

function BestPosts({ posts }: { posts: Post[] }) {
  const best = topPieces(toPieces(posts), 3);
  if (!best.length) return null;
  return (
    <ChartPanel title="Best posts" note="Most views so far">
      <ChartRows>
        {best.map((p) => (
          <PostRow key={p.id} href={p.url ?? undefined} external media={p.media[0]} text={p.caption} title={postTitle(p)}
            meta={[`${compact(p.views ?? 0)} views`, p.formatName].filter(Boolean).join(" · ")} />
        ))}
      </ChartRows>
    </ChartPanel>
  );
}

export async function SocialsOverview({ product, days: asked }: { product: Product; days?: string | string[] }) {
  const days = readPeriod(asked, periods, 30);
  const [activity, channels] = await Promise.all([getActivity([product.id]), listProductChannels(product.id)]);
  const { now } = activity;
  const stats = statsFor(activity);
  const keys = new Set(dayKeys(now, days));
  const sent = activity.posts.filter((p) => p.sentAt !== null && keys.has(dayKeys(p.sentAt, 1)[0]));
  return (
    <Page>
      <PageHeader title="Socials overview" description={`${product.name} · Socials`} actions={<RangeMenu value={days} unit="days" options={periods} />} />
      <Dashboard>
        <FreshNumbers />
        <DashboardRow split="stats">
          <TrendStat label="Views, 7 days" {...stats.views} />
          <TrendStat label="Posts, 7 days" {...stats.posts} />
          <TrendStat label="Views per post" {...stats.average} />
          <TrendStat label="Followers gained" value={null} note="Not connected" />
        </DashboardRow>
        <DashboardRow split="wider">
          <ViewsPerDay activity={activity} days={days} />
          <ViewsByChannel activity={activity} channels={channels} />
        </DashboardRow>
        <DashboardRow split="even">
          <Formats posts={sent} />
          <BestTime posts={sent} channels={channels} />
        </DashboardRow>
        <BestPosts posts={sent} />
      </Dashboard>
    </Page>
  );
}
