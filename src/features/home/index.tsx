import { ChartPanel, Dashboard, DashboardRow, EmptyState, LineChart, Page, PageHeader, ProductRow, ProductRows, RangeMenu, SeriesChart, TrendStat, seriesColors } from "@/components/shared";
import { countIn, dayKeys, dayLabel, plural, readPeriod, series, statsFor, toPieces } from "@/features/socials";
import { NewProduct } from "@/features/products";
import { FreshRevenue, mrrPerWeek, mrrStat, revenuePerMonth, revenueStat } from "@/features/revenue";
import type { Books } from "@/lib/books";
import { isOn } from "@/lib/modules";
import { money, utcDays } from "@/lib/revenue";
import type { Product } from "@/lib/types";
import { getActivity, type Activity } from "@/server/activity";
import { listProducts } from "@/server/db/products";
import { revenueActivity } from "@/server/revenue";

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

/** What it earns, and the line next to it. One-time sales have no MRR, so they show the month instead. */
function earns(books: Books, now: number, weeks: number) {
  if (books.recurring) return { text: `${money(books.mrr)} MRR`, points: mrrPerWeek(books, now, weeks).map((p) => p.value) };
  return { text: `${revenueStat(books, now).value} this month`, points: revenuePerMonth(books.sales ?? [], now).map((m) => m.value) };
}

function ProductLine({ product, activity, weeks, index, revenue }: { product: Product; revenue: Books | null; activity: Activity; weeks: number; index: number }) {
  const { now } = activity;
  const pieces = toPieces(activity.posts.filter((p) => p.productId === product.id));
  const earning = revenue && earns(revenue, now, weeks);
  return (
    <ProductRow href={`/p/${product.slug}`} name={product.name} icon={product.icon} revenue={!isOn(product, "revenue") ? "" : earning?.text ?? "MRR not connected"}
      activity={isOn(product, "posts") ? `${plural(countIn(pieces, dayKeys(now, 7)), "post")} this week` : ""}
      points={earning ? earning.points : isOn(product, "posts") ? series(now, weeks, 7, (keys) => countIn(pieces, keys)) : []} color={seriesColors[index % seriesColors.length]} />
  );
}

type Earning = { product: Product; index: number; revenue: Books };

function MrrChart({ earning: all, now, weeks }: { earning: Earning[]; now: number; weeks: number }) {
  const earning = all.filter((e) => e.revenue.recurring);
  if (!earning.length) {
    const ends = Array.from({ length: weeks }, (_, i) => ({ label: dayLabel(dayKeys(now, 1, (weeks - 1 - i) * 7)[0]), value: 0 }));
    return <LineChart unit="MRR" height={220} points={ends} empty={all.length ? "No subscriptions yet" : "Not connected"} />;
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
  const [activity, saved] = await Promise.all([getActivity(products.filter((p) => isOn(p, "posts")).map((p) => p.id)), Promise.all(products.map((p) => (isOn(p, "revenue") ? revenueActivity(p.id) : null)))]);
  const earning = products.flatMap((product, index) => { const revenue = saved[index]?.data; return revenue ? [{ product, index, revenue }] : []; });
  const reading = products.filter((_, i) => saved[i]?.data || saved[i]?.waiting).map((p) => p.id);
  const mrr = mrrStat(earning.map((e) => e.revenue), activity.now);
  const expected = products.filter((p) => isOn(p, "revenue")).length;
  const partly = earning.length > 0 && earning.length < expected;
  const { now } = activity;
  const stats = statsFor(activity);
  return (
    <Page>
      <PageHeader title="Home" description="All products" actions={<RangeMenu value={weeks} unit="weeks" options={periods} />} />
      <Dashboard>
        {reading.length > 0 && <FreshRevenue productIds={reading} fetchedAt={earning.length ? Math.min(...earning.map((e) => e.revenue.fetchedAt)) : null} />}
        <DashboardRow split="stats">
          <TrendStat label={partly ? `MRR, ${earning.length} of ${expected} products` : "MRR, all products"} {...mrr} />
          <TrendStat label="Views this week" {...stats.views} />
          <TrendStat label="Signups this week" value={null} note="Not connected" />
          <TrendStat label="Posts this week" {...stats.posts} />
        </DashboardRow>
        <DashboardRow split="cards">
          <ChartPanel title="MRR by product" note={`Last ${weeks} weeks`}>
            <MrrChart earning={earning} now={now} weeks={weeks} />
          </ChartPanel>
          <ChartPanel title="Products">
            <ProductRows>{products.map((p, i) => <ProductLine key={p.id} product={p} revenue={saved[i]?.data ?? null} activity={activity} weeks={weeks} index={i} />)}</ProductRows>
          </ChartPanel>
        </DashboardRow>
      </Dashboard>
    </Page>
  );
}
