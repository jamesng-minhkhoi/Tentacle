import { ChartEmpty, ChartPanel, ChartRows, Dashboard, DashboardRow, Funnel, LineChart, Page, PageHeader, PostRow, RangeMenu, TrendStat } from "@/components/shared";
import { Button } from "@/components/ui";
import { dayKeys, dayLabel, postTitle, readPeriod, statsFor } from "@/features/socials";
import { FreshRevenue, mrrStat, newPaying, payingStat, revenueStat, soldStat } from "@/features/revenue";
import type { Books } from "@/lib/books";
import { isOn, moduleIds, modules, settingsOf } from "@/lib/modules";
import type { Channel, Post, Product } from "@/lib/types";
import { formatWhen, localZone } from "@/lib/when";
import { getActivity, type Activity } from "@/server/activity";
import { listPosts } from "@/server/db/posts";
import { listProductChannels } from "@/server/db/products";
import { revenueActivity } from "@/server/revenue";

const periods = [7, 30, 90];
const notConnected = "Not connected";

/** "Today 18:30" */
function shortWhen(at: number, now: number, zone: string) {
  const when = formatWhen(at, now, zone).replace(" at ", " ");
  return when.charAt(0).toUpperCase() + when.slice(1);
}

function UpNext({ queued, channels, slug, now }: { queued: Post[]; channels: Channel[]; slug: string; now: number }) {
  const groups = [...Map.groupBy(queued.filter((p) => p.dueAt !== null && p.dueAt > now), (p) => p.groupId).values()].slice(0, 3);
  return (
    <ChartPanel title="Going out next">
      {groups.length === 0 ? <ChartEmpty>Nothing in the queue</ChartEmpty> : (
        <ChartRows>
          {groups.map(([post]) => (
            <PostRow key={post.groupId} href={`/p/${slug}/socials/queue`} media={post.media[0]} text={post.caption} title={postTitle(post)}
              meta={shortWhen(post.dueAt ?? now, now, channels.find((c) => c.id === post.channelId)?.timezone ?? localZone())} />
          ))}
        </ChartRows>
      )}
    </ChartPanel>
  );
}

/** Nothing here to draw a chart from: say what is on. The Settings button is right above. */
function NoCharts({ product }: { product: Product }) {
  const on = moduleIds.filter((m) => isOn(product, m)).map((m) => modules[m].name);
  return (
    <ChartPanel title="Nothing to show here yet">
      <ChartEmpty>{on.length ? `${new Intl.ListFormat("en").format(on)} ${on.length > 1 ? "are" : "is"} on, with ${on.length > 1 ? "their" : "its"} own page in the sidebar.` : "Every part of Tentacle is off for this product."} This page fills in with Socials or Revenue.</ChartEmpty>
    </ChartPanel>
  );
}

type Shown = { product: Product; days: number; activity: Activity; revenue: Books | null };

function Stats({ product, days, activity, revenue }: Shown) {
  const [posts, earns] = [isOn(product, "posts"), isOn(product, "revenue")];
  const { now } = activity;
  const sold = revenue && !revenue.recurring ? revenue.polar : null; // One-time sales only: MRR would mean nothing.
  return (
    <DashboardRow split={posts && earns ? "stats" : "stats-pair"}>
      {earns && (revenue && sold ? <TrendStat label="Revenue this month" {...revenueStat(revenue, now)} /> : <TrendStat label="MRR" {...mrrStat(revenue ? [revenue] : [], now)} />)}
      {posts && <TrendStat label={`Views, ${days} days`} {...statsFor(activity, days).views} />}
      {posts && <TrendStat label={`Signups, ${days} days`} value={null} note={notConnected} />}
      {earns && (sold ? <TrendStat label="Sales this month" {...soldStat(sold, now)} /> : <TrendStat label="Paying users" {...payingStat(revenue, now)} />)}
    </DashboardRow>
  );
}

/** What posts lead to. The last step is only there for a product that earns. */
function PostsFunnel({ product, days, activity, revenue }: Shown) {
  const { value } = statsFor(activity, days).views;
  const paying = newPaying(revenue, activity.now, days);
  return (
    <ChartPanel title={isOn(product, "revenue") ? "From a post to a paying user" : "From a post to a signup"} note={`Last ${days} days. Only views ${revenue ? "and paying users " : ""}are connected so far`}>
      <Funnel steps={[
        { label: "Views", value, note: value === null ? "No numbers yet" : undefined },
        ...["Profile visits", "Site visits", "Signups"].map((label) => ({ label, value: null, note: notConnected })),
        ...(isOn(product, "revenue") ? [{ label: "Paying", value: paying === null ? null : paying.toLocaleString("en-US"), note: revenue ? "new this period" : notConnected }] : []),
      ]} />
    </ChartPanel>
  );
}

export async function ProductOverview({ product, days: asked }: { product: Product; days?: string | string[] }) {
  const days = readPeriod(asked, periods, 7);
  const charts = isOn(product, "posts", "revenue");
  const [activity, queued, channels, { data: saved, waiting }] = await Promise.all([getActivity([product.id]), listPosts(product.id, ["scheduled", "sending"]), listProductChannels(product.id), revenueActivity(product.id)]);
  const revenue = isOn(product, "revenue") ? saved : null;
  const shown = { product, days, activity, revenue };
  const month = dayKeys(activity.now, 30).map((key) => ({ label: dayLabel(key), value: 0 }));
  return (
    <Page>
      <PageHeader title={product.name} description="Overview" actions={<>{charts && <RangeMenu value={days} unit="days" options={periods} />}<Button icon="settings" href={settingsOf(product.slug)}>Settings</Button></>} />
      <Dashboard>
        {isOn(product, "revenue") && (revenue || waiting) && <FreshRevenue productIds={[product.id]} fetchedAt={revenue?.fetchedAt ?? null} />}
        {charts ? <Stats {...shown} /> : <NoCharts product={product} />}
        {isOn(product, "posts") && (
          <DashboardRow split="cards">
            <PostsFunnel {...shown} />
            <UpNext queued={queued} channels={channels} slug={product.slug} now={activity.now} />
            <ChartPanel title="Signups per day" note="Last 30 days">
              <LineChart unit="Signups per day" height={148} lines={2} points={month} empty={notConnected} />
            </ChartPanel>
          </DashboardRow>
        )}
      </Dashboard>
    </Page>
  );
}
