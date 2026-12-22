import { BarList, ChartEmpty, ChartPanel, Dashboard, DashboardRow, LineChart, Page, PageHeader, RangeMenu, TrendStat } from "@/components/shared";
import { Link } from "@/components/ui";
import { dayLabel } from "@/lib/days";
import { searchPeriods } from "@/lib/search";
import type { Product } from "@/lib/types";
import { searchActivity, type SearchActivity } from "@/server/search";
import { SiteChecks } from "./checks";
import { FixList } from "./fix-list";
import { FreshSearch } from "./fresh-search";
import { clicksPerDay, clickStat, installStat, ratingStat, siteChecks, siteStat } from "./summary";

const shown = 5;

function readDays(value: string | string[] | undefined) {
  const days = Number(value);
  return searchPeriods.includes(days) ? days : 28;
}

function GoogleCharts({ data, days }: { data: SearchActivity; days: number }) {
  const points = clicksPerDay(data.days.clicks, days);
  const queries = (data.google?.queries[days] ?? []).slice(0, 6);
  const connect = <ChartEmpty><Link href="/settings">Connect Google Search Console</Link> to see this.</ChartEmpty>;
  const end = points.at(-1)?.day;
  return (
    <DashboardRow split="wider">
      <ChartPanel title="Clicks from Google per day" note={end ? `Up to ${dayLabel(end)}. Google reports a few days late` : undefined}>
        {!data.google?.property ? connect : points.length > 1 ? <LineChart unit="clicks" height={150} points={points} /> : <ChartEmpty>Google has no clicks to show yet.</ChartEmpty>}
      </ChartPanel>
      <ChartPanel title="What people searched" note={`Clicks, last ${days} days`}>
        {!data.google?.property ? connect : queries.length ? <BarList bars={queries.map((q) => ({ label: q.query, hint: `position ${Math.round(q.position)}`, value: q.clicks, text: q.clicks.toLocaleString("en-US") }))} />
          : <ChartEmpty>Google hides searches made by only a few people.</ChartEmpty>}
      </ChartPanel>
    </DashboardRow>
  );
}

function Stats({ data, days, site }: { data: SearchActivity; days: number; site: string | null }) {
  const { clicks, appStore, play, ratings } = data.days;
  const { google, apple } = data;
  return (
    <DashboardRow split="stats">
      <TrendStat label="Clicks from Google" {...clickStat(Boolean(google?.property), clicks, days)} />
      <TrendStat label="Store installs" {...installStat(apple !== null || Boolean(google?.play), [appStore, play], days)} />
      <TrendStat label="Store rating" {...ratingStat(data.listing, ratings, apple?.reviews ?? null, data.now, days)} />
      <TrendStat label="Website" {...siteStat(site, data.status, data.deployedAt, data.now)} chart={false} />
    </DashboardRow>
  );
}

function Checks({ data, product }: { data: SearchActivity; product: Product }) {
  const down = data.status?.up === false;
  const claims = data.fixes.filter((f) => f.kind === "llms-claim").length;
  const hasLlms = Boolean(data.site?.llms ?? data.place?.siteFolder);
  return (
    <ChartPanel title="Can AI read your site?" note="What ChatGPT, Claude and others can see">
      <SiteChecks productId={product.id} checks={data.site && !down ? siteChecks(data.site) : []} down={down} hasSite={product.siteUrl !== null} llms={hasLlms ? { claims, checkedAt: data.claims?.checkedAt ?? null } : null} />
    </ChartPanel>
  );
}

export async function SearchOverview({ product, days: asked }: { product: Product; days?: string | string[] }) {
  const days = readDays(asked);
  const data = await searchActivity(product);
  return (
    <Page>
      <PageHeader title="Search" description={`${product.name} · Google, app stores and AI answers`} actions={<RangeMenu value={days} unit="days" options={searchPeriods} />} />
      <Dashboard>
        <FreshSearch productId={product.id} />
        <Stats data={data} days={days} site={product.siteUrl} />
        <DashboardRow split="wider">
          <ChartPanel title="Fix next" note="Most to gain first. Nothing changes until you approve it">
            <FixList productId={product.id} fixes={data.fixes.slice(0, shown)} waiting={!data.google?.property && !data.apple} />
          </ChartPanel>
          <Checks data={data} product={product} />
        </DashboardRow>
        <GoogleCharts data={data} days={days} />
      </Dashboard>
    </Page>
  );
}
