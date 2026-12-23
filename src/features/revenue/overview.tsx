import { BarList, ChangeChart, ChartEmpty, ChartPanel, Dashboard, DashboardRow, LineChart, Page, PageHeader, TrendStat } from "@/components/shared";
import { Link } from "@/components/ui";
import { plural } from "@/lib/days";
import { money, type RevenueData } from "@/lib/revenue";
import { settingsOf } from "@/lib/modules";
import type { Product } from "@/lib/types";
import { revenueActivity } from "@/server/revenue";
import { FreshRevenue } from "./fresh-revenue";
import { MonthMenu } from "./month-menu";
import { averageStat, churnStat, monthSteps, mrrPerWeek, mrrStat, payingStat } from "./summary";

function Charts({ data, now, month }: { data: RevenueData; now: number; month: "this" | "last" }) {
  const { label, ...churn } = churnStat(data, now);
  const points = mrrPerWeek(data, now, 12);
  const steps = monthSteps(data, now, month === "this" ? 0 : 1);
  return (
    <>
      <DashboardRow split="stats">
        <TrendStat label="MRR" {...mrrStat([data], now)} />
        <TrendStat label="Paying users" {...payingStat(data, now)} />
        <TrendStat label="Avg. per user" {...averageStat(data, now)} />
        <TrendStat label={label} {...churn} />
      </DashboardRow>
      <DashboardRow split="cards">
        <ChartPanel title="MRR" note={`Last ${plural(points.length, "week")}`}><LineChart money unit="MRR" height={206} points={points} /></ChartPanel>
        <ChartPanel title={`What changed ${month} month`} note="Blue adds, red subtracts">
          {steps ? <ChangeChart rows={steps} /> : <ChartEmpty>RevenueCat has no numbers for this month.</ChartEmpty>}
        </ChartPanel>
        <ChartPanel title="MRR by plan">
          {data.plans?.length ? <BarList bars={data.plans.map((p) => ({ label: p.name, value: p.value, text: money(p.value) }))} />
            : <ChartEmpty>{data.plans ? "No paying plans yet." : "RevenueCat didn't send this."}</ChartEmpty>}
        </ChartPanel>
      </DashboardRow>
    </>
  );
}

export async function RevenueOverview({ product, month: asked }: { product: Product; month?: string | string[] }) {
  const month = asked === "last" ? "last" : "this";
  const { data, now } = await revenueActivity(product.id);
  return (
    <Page>
      <PageHeader title="Revenue" description={data ? `${product.name} · US dollars, from RevenueCat` : product.name} actions={data && <MonthMenu value={month} />} />
      <Dashboard>
        {data ? <>
          <FreshRevenue productIds={[product.id]} fetchedAt={data.fetchedAt} />
          <Charts data={data} now={now} month={month} />
        </> : <ChartPanel title="Not connected yet"><ChartEmpty><Link href={settingsOf(product.slug, "RevenueCat")}>Add this product&apos;s RevenueCat key</Link> to see its MRR, paying users and churn here.</ChartEmpty></ChartPanel>}
      </Dashboard>
    </Page>
  );
}
