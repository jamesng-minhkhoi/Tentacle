import { ChartPanel, Dashboard, DashboardRow, EmptyState, LineChart, Page, PageHeader, ProductRow, ProductRows, RangeMenu, SeriesChart, TrendStat, seriesColors } from "@/components/shared";
import { mediaUrl } from "@/components/ui";
import { countIn, dayKeys, dayLabel, plural, readPeriod, series, statsFor, toPieces } from "@/features/growth";
import { NewProduct } from "@/features/products";
import { FreshRevenue, mrrPerWeek, mrrStat } from "@/features/revenue";
import { isOn } from "@/lib/modules";
import { money, utcDays, type RevenueData } from "@/lib/revenue";
import type { Product } from "@/lib/types";
import { getActivity, type Activity } from "@/server/activity";
import { getAsset } from "@/server/db/create";
import { listProducts } from "@/server/db/products";
import { savedRevenue } from "@/server/revenue";

const periods = [4, 12, 26];

function FirstRun() {
  return (
    <Page>
      <PageHeader title="Home" description="All products" />
      <EmptyState title="Add your first product" muted="then write a post for it"
        description="Point Tentacle at the folder it lives in. Nothing in that folder is changed." action={<NewProduct look="primary" />} />
    </Page>
  );
}

async function ProductLine({ product, activity, weeks, index, revenue }: { product: Product; revenue: RevenueData | null; activity: Activity; weeks: number; index: number }) {
  const { now } = activity;
  const pieces = toPieces(activity.posts.filter((p) => p.productId === product.id));
  const icon = product.iconAssetId ? await getAsset(product.iconAssetId) : null;
  return (
    <ProductRow href={`/p/${product.slug}`} name={product.name} iconSrc={icon?.file ? mediaUrl(icon.file) : undefined} revenue={!isOn(product, "revenue") ? "" : revenue ? `${money(revenue.mrr)} MRR` : "MRR not connected"}
      activity={isOn(product, "posts") ? `${plural(countIn(pieces, dayKeys(now, 7)), "post")} this week` : ""}
      points={revenue ? mrrPerWeek(revenue, now, weeks).map((p) => p.value) : isOn(product, "posts") ? series(now, weeks, 7, (keys) => countIn(pieces, keys)) : []} color={seriesColors[index % seriesColors.length]} />
  );
}

type Earning = { product: Product; index: number; revenue: RevenueData };

function MrrChart({ earning, now, weeks }: { earning: Earning[]; now: number; weeks: number }) {
  if (!earning.length) {
    const ends = Array.from({ length: weeks }, (_, i) => ({ label: dayLabel(dayKeys(now, 1, (weeks - 1 - i) * 7)[0]), value: 0 }));
    return <LineChart unit="MRR" height={220} points={ends} empty="Not connected" />;
  }
  if (earning.length === 1) return <LineChart money unit={`${earning[0].product.name} MRR`} height={220} points={mrrPerWeek(earning[0].revenue, now, weeks)} />;
  const days = utcDays(now, weeks, 7);
  return (
    <SeriesChart unit="MRR by product" labels={days.map(dayLabel)} series={earning.map(({ product, revenue, index }) => {
      const points = new Map(mrrPerWeek(revenue, now, weeks).map((p) => [p.day, p.value]));
      return { name: product.name, color: seriesColors[index % seriesColors.length], values: days.map((day) => points.get(day) ?? null) };
    })} />
  );
}

export async function Home({ weeks: asked }: { weeks?: string | string[] }) {
  const products = await listProducts();
  if (!products.length) return <FirstRun />;
  const weeks = readPeriod(asked, periods, 12);
  const [activity, saved] = await Promise.all([getActivity(products.filter((p) => isOn(p, "posts")).map((p) => p.id)), Promise.all(products.map((p) => (isOn(p, "revenue") ? savedRevenue(p.id) : null)))]);
  const earning = products.flatMap((product, index) => { const revenue = saved[index]?.data; return revenue ? [{ product, index, revenue }] : []; });
  const mrr = mrrStat(earning.map((e) => e.revenue), activity.now);
  const expected = products.filter((p) => isOn(p, "revenue")).length;
  const partly = earning.length > 0 && earning.length < expected;
  const { now } = activity;
  const stats = statsFor(activity);
  return (
    <Page>
      <PageHeader title="Home" description="All products" actions={<RangeMenu value={weeks} unit="weeks" options={periods} />} />
      <Dashboard>
        {earning.length > 0 && <FreshRevenue productIds={earning.map((e) => e.product.id)} fetchedAt={Math.min(...earning.map((e) => e.revenue.fetchedAt))} />}
        <DashboardRow split="stats">
          <TrendStat label={partly ? `MRR, ${earning.length} of ${expected} products` : "MRR, all products"} {...mrr} />
          <TrendStat label="Views this week" {...stats.views} />
          <TrendStat label="Signups this week" value={null} note="Not connected" />
          <TrendStat label="Posts this week" {...stats.posts} />
        </DashboardRow>
        <ChartPanel title="MRR by product" note={`Last ${weeks} weeks`}>
          <MrrChart earning={earning} now={now} weeks={weeks} />
        </ChartPanel>
        <ChartPanel title="Products">
          <ProductRows>{products.map((p, i) => <ProductLine key={p.id} product={p} revenue={saved[i]?.data ?? null} activity={activity} weeks={weeks} index={i} />)}</ProductRows>
        </ChartPanel>
      </Dashboard>
    </Page>
  );
}
