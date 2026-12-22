import { ChartEmpty, ChartPanel, ChartRows, Dashboard, DashboardRow, Funnel, LineChart, Page, PageHeader, PostRow, RangeMenu, TrendStat } from "@/components/shared";
import { dayKeys, dayLabel, postTitle, readPeriod, statsFor } from "@/features/growth";
import { FreshRevenue, mrrStat, newPaying, payingStat } from "@/features/revenue";
import type { Channel, Post, Product } from "@/lib/types";
import { formatWhen, localZone } from "@/lib/when";
import { getActivity } from "@/server/activity";
import { listPosts } from "@/server/db/posts";
import { listProductChannels } from "@/server/db/products";
import { revenueActivity } from "@/server/revenue";
import { ProductMenu } from "./product-menu";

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
            <PostRow key={post.groupId} href={`/p/${slug}/growth/queue`} media={post.media[0]} text={post.caption} title={postTitle(post)}
              meta={shortWhen(post.dueAt ?? now, now, channels.find((c) => c.id === post.channelId)?.timezone ?? localZone())} />
          ))}
        </ChartRows>
      )}
    </ChartPanel>
  );
}

export async function ProductOverview({ product, days: asked }: { product: Product; days?: string | string[] }) {
  const days = readPeriod(asked, periods, 7);
  const [activity, queued, channels, { data: revenue }] = await Promise.all([getActivity([product.id]), listPosts(product.id, ["scheduled", "sending"]), listProductChannels(product.id), revenueActivity(product.id)]);
  const { views } = statsFor(activity, days);
  const { now } = activity;
  const paying = newPaying(revenue, now, days);
  const month = dayKeys(now, 30).map((key) => ({ label: dayLabel(key), value: 0 }));
  return (
    <Page>
      <PageHeader title={product.name} description="Overview" actions={<>
        <RangeMenu value={days} unit="days" options={periods} />
        <ProductMenu id={product.id} name={product.name} slug={product.slug} queued={queued.length} />
      </>} />
      <Dashboard>
        {revenue && <FreshRevenue productIds={[product.id]} fetchedAt={revenue.fetchedAt} />}
        <DashboardRow split="stats">
          <TrendStat label="MRR" {...mrrStat(revenue ? [revenue] : [], now)} />
          <TrendStat label={`Views, ${days} days`} {...views} />
          <TrendStat label={`Signups, ${days} days`} value={null} note={notConnected} />
          <TrendStat label="Paying users" {...payingStat(revenue, now)} />
        </DashboardRow>
        <DashboardRow split="wide">
          <ChartPanel title="From a post to a paying user" note={`Last ${days} days. Only views ${revenue ? "and paying users " : ""}are connected so far`}>
            <Funnel steps={[
              { label: "Views", value: views.value, note: views.value === null ? "No numbers yet" : undefined },
              ...["Profile visits", "Site visits", "Signups"].map((label) => ({ label, value: null, note: notConnected })),
              { label: "Paying", value: paying === null ? null : paying.toLocaleString("en-US"), note: revenue ? "new this period" : notConnected },
            ]} />
          </ChartPanel>
          <UpNext queued={queued} channels={channels} slug={product.slug} now={now} />
        </DashboardRow>
        <ChartPanel title="Signups per day" note="Last 30 days">
          <LineChart unit="Signups per day" height={148} lines={2} points={month} empty={notConnected} />
        </ChartPanel>
      </Dashboard>
    </Page>
  );
}
