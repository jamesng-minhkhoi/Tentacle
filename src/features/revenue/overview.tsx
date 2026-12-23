import { BarList, ChangeChart, ChartEmpty, ChartKey, ChartPanel, ColumnChart, Dashboard, DashboardRow, Page, PageHeader, TrendStat, type Bar } from "@/components/shared";
import { Link } from "@/components/ui";
import type { Books } from "@/lib/books";
import { settingsOf } from "@/lib/modules";
import type { PolarData } from "@/lib/revenue";
import type { Product } from "@/lib/types";
import { revenueActivity } from "@/server/revenue";
import { FreshRevenue } from "./fresh-revenue";
import { MonthMenu } from "./month-menu";
import { averageSaleStat, checkoutStat, keptSteps, revenuePerMonth, revenueStat, sellerBars, soldStat, sourceBars, type Back } from "./sales";
import { churnStat, monthSteps, mrrStat, payingStat } from "./summary";

type Shown = { books: Books; now: number; back: Back };
const monthOf = (back: Back) => (back ? "last month" : "this month");
const notSent = "RevenueCat didn't send this.";

function PerMonth({ books, now }: Shown) {
  if (!books.sales) return <ChartPanel title="Revenue per month"><ChartEmpty>{notSent}</ChartEmpty></ChartPanel>;
  const columns = revenuePerMonth(books.sales, now);
  return (
    <ChartPanel title="Revenue per month" note={books.recurring ? <ChartKey items={[{ label: "Subscriptions", color: "blue" }, { label: "One-time", color: "light" }]} /> : "Last 6 months"}>
      <ColumnChart money unit="Revenue per month" height={170} topName="one-time" columns={books.recurring ? columns : columns.map(({ label, value }) => ({ label, value }))} />
    </ChartPanel>
  );
}

function Ranking({ title, bars, back }: { title: string; bars: Bar[] | null; back: Back }) {
  const sold = bars?.some((b) => b.value);
  return <ChartPanel title={`${title} ${monthOf(back)}`}>{bars && sold ? <BarList bars={bars} /> : <ChartEmpty>{bars ? `Nothing sold ${monthOf(back)}.` : notSent}</ChartEmpty>}</ChartPanel>;
}

/** For a product with subscriptions, in one store or in several. */
function Combined(shown: Shown) {
  const { books, now, back } = shown;
  const { label, ...churn } = churnStat(books, now);
  const steps = monthSteps(books, now, back);
  return (
    <>
      <DashboardRow split="stats">
        <TrendStat label={`Revenue ${monthOf(back)}`} {...revenueStat(books, now, back)} />
        <TrendStat label="MRR" {...mrrStat([books], now)} />
        <TrendStat label="Paying subscribers" {...payingStat(books, now)} />
        <TrendStat label={label} {...churn} />
      </DashboardRow>
      <DashboardRow split="cards">
        <PerMonth {...shown} />
        <Ranking title="Where it came from" bars={sourceBars(books, now, back)} back={back} />
        <ChartPanel title={`What changed in MRR ${monthOf(back)}`} note="Blue adds, red subtracts">
          {steps ? <ChangeChart rows={steps} /> : <ChartEmpty>No numbers for this month.</ChartEmpty>}
        </ChartPanel>
        <Ranking title="Best sellers" bars={sellerBars(books, now, back)} back={back} />
      </DashboardRow>
    </>
  );
}

/** For a product that only has one-time sales: MRR and churn would mean nothing. */
function OneTime({ polar, ...shown }: Shown & { polar: PolarData }) {
  const { books, now, back } = shown;
  const kept = keptSteps(polar, now, back);
  return (
    <>
      <DashboardRow split="stats">
        <TrendStat label={`Revenue ${monthOf(back)}`} {...revenueStat(books, now, back)} />
        <TrendStat label="Sales" {...soldStat(polar, now, back)} />
        <TrendStat label="Average sale" {...averageSaleStat(polar, now, back)} />
        <TrendStat label="Checkouts that ended in a sale" {...checkoutStat(polar, now, back)} />
      </DashboardRow>
      <DashboardRow split="cards">
        <PerMonth {...shown} />
        <ChartPanel title={`What you ${back ? "kept" : "keep"} ${monthOf(back)}`} note="After Polar's fees">{kept ? <ChangeChart rows={kept} /> : <ChartEmpty>Nothing sold {monthOf(back)}.</ChartEmpty>}</ChartPanel>
        <Ranking title="Best sellers" bars={sellerBars(books, now, back)} back={back} />
      </DashboardRow>
    </>
  );
}

const Empty = ({ slug, waiting }: { slug: string; waiting: boolean }) => (waiting
  ? <ChartPanel title="Reading Polar"><ChartEmpty>Your sales show up here in a few seconds.</ChartEmpty></ChartPanel>
  : <ChartPanel title="Not connected yet"><ChartEmpty>Connect <Link href={settingsOf(slug, "RevenueCat")}>RevenueCat</Link> for the app stores or <Link href={settingsOf(slug, "Polar")}>Polar</Link> for your own checkout to see sales, MRR and churn here.</ChartEmpty></ChartPanel>);

export async function RevenueOverview({ product, month: asked }: { product: Product; month?: string | string[] }) {
  const back = asked === "last" ? 1 : 0;
  const { data: books, waiting, now } = await revenueActivity(product.id);
  return (
    <Page>
      <PageHeader title="Revenue" description={books ? `${product.name} · before store fees` : product.name} actions={books && <MonthMenu value={back ? "last" : "this"} />} />
      <Dashboard>
        {(books || waiting) && <FreshRevenue productIds={[product.id]} fetchedAt={books?.fetchedAt ?? null} />}
        {!books ? <Empty slug={product.slug} waiting={waiting} /> : books.polar && !books.recurring ? <OneTime books={books} polar={books.polar} now={now} back={back} /> : <Combined books={books} now={now} back={back} />}
      </Dashboard>
    </Page>
  );
}
