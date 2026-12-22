import { ChartPanel, Dashboard, DashboardRow, EmptyState, LineChart, Page, PageHeader, ProductRow, ProductRows, RangeMenu, TrendStat, seriesColors } from "@/components/shared";
import { mediaUrl } from "@/components/ui";
import { countIn, dayKeys, dayLabel, plural, readPeriod, series, statsFor, toPieces } from "@/features/growth";
import { NewProduct } from "@/features/products";
import type { Product } from "@/lib/types";
import { getActivity, type Activity } from "@/server/activity";
import { getAsset } from "@/server/db/create";
import { listProducts } from "@/server/db/products";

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

async function ProductLine({ product, activity, weeks, index }: { product: Product; activity: Activity; weeks: number; index: number }) {
  const { now } = activity;
  const pieces = toPieces(activity.posts.filter((p) => p.productId === product.id));
  const icon = product.iconAssetId ? await getAsset(product.iconAssetId) : null;
  return (
    <ProductRow href={`/p/${product.slug}`} name={product.name} iconSrc={icon?.file ? mediaUrl(icon.file) : undefined} revenue="MRR not connected"
      activity={`${plural(countIn(pieces, dayKeys(now, 7)), "post")} this week`} points={series(now, weeks, 7, (keys) => countIn(pieces, keys))} color={seriesColors[index % seriesColors.length]} />
  );
}

export async function Home({ weeks: asked }: { weeks?: string | string[] }) {
  const products = await listProducts();
  if (!products.length) return <FirstRun />;
  const weeks = readPeriod(asked, periods, 12);
  const activity = await getActivity(products.map((p) => p.id));
  const { now } = activity;
  const stats = statsFor(activity);
  const weekEnds = Array.from({ length: weeks }, (_, i) => ({ label: dayLabel(dayKeys(now, 1, (weeks - 1 - i) * 7)[0]), value: 0 }));
  return (
    <Page>
      <PageHeader title="Home" description="All products" actions={<RangeMenu value={weeks} unit="weeks" options={periods} />} />
      <Dashboard>
        <DashboardRow split="stats">
          <TrendStat label="MRR, all products" value={null} note="Not connected" />
          <TrendStat label="Views this week" {...stats.views} />
          <TrendStat label="Signups this week" value={null} note="Not connected" />
          <TrendStat label="Posts this week" {...stats.posts} />
        </DashboardRow>
        <ChartPanel title="MRR by product" note={`Last ${weeks} weeks`}>
          <LineChart unit="MRR" height={220} points={weekEnds} empty="Not connected" />
        </ChartPanel>
        <ChartPanel title="Products">
          <ProductRows>{products.map((p, i) => <ProductLine key={p.id} product={p} activity={activity} weeks={weeks} index={i} />)}</ProductRows>
        </ChartPanel>
      </Dashboard>
    </Page>
  );
}
