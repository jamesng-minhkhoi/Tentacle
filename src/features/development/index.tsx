import { BarList, ChartEmpty, ChartPanel, ColumnChart, Dashboard, DashboardRow, Page, PageHeader, RangeMenu, Timeline, TimelineItem, TrendStat } from "@/components/shared";
import { Link } from "@/components/ui";
import { readPeriod } from "@/features/socials";
import { dayKey, dayLabel, plural } from "@/lib/days";
import { repoName, type RepoData } from "@/lib/repo";
import { settingsOf } from "@/lib/modules";
import type { Product } from "@/lib/types";
import { repoActivity } from "@/server/development";
import { FreshRepo } from "./fresh-repo";
import { buildStat, issueStat, mergedPerWeek, mergedStat, shipped, versionStat, workSplit } from "./summary";

const periods = [7, 30, 90];

function Shipped({ data, now }: { data: RepoData; now: number }) {
  const items = shipped(data, 5);
  const day = (at: number) => (dayKey(at) === dayKey(now) ? "Today" : dayLabel(dayKey(at)));
  return (
    <ChartPanel title="What shipped">
      {items.length
        ? <Timeline>{items.map((i) => <TimelineItem key={i.url} title={i.title} href={i.url} meta={[day(i.at), i.version && `v${i.version.replace(/^v/, "")}`].filter(Boolean).join(" · ")} />)}</Timeline>
        : <ChartEmpty>No new features merged in the last 90 days.</ChartEmpty>}
    </ChartPanel>
  );
}

function Charts({ data, now, days }: { data: RepoData; now: number; days: number }) {
  const split = workSplit(data, now, days);
  const { label, ...versions } = versionStat(data, now);
  const columns = mergedPerWeek(data, now);
  return (
    <>
      <DashboardRow split="stats">
        <TrendStat label={label} {...versions} />
        <TrendStat label="PRs merged, 7 days" {...mergedStat(data, now)} />
        <TrendStat label="Open issues" {...issueStat(data, now)} />
        <TrendStat label="Build passing" {...buildStat(data, now)} />
      </DashboardRow>
      <DashboardRow split="cards">
        <ChartPanel title="PRs merged per week" note={`Last ${plural(columns.length, "week")}`}><ColumnChart unit="PRs merged per week" columns={columns} /></ChartPanel>
        <Shipped data={data} now={now} />
        <ChartPanel title="Where the work went" note={`Merged PRs, last ${days} days`}>
          {split.some((row) => row.value > 0) ? <BarList bars={split} /> : <ChartEmpty>Nothing merged in this period.</ChartEmpty>}
        </ChartPanel>
      </DashboardRow>
    </>
  );
}

export async function DevelopmentOverview({ product, days: asked }: { product: Product; days?: string | string[] }) {
  const days = readPeriod(asked, periods, 30);
  const { data, now } = await repoActivity(product);
  const linked = repoName(product.repoUrl) !== null;
  const about = data ? [product.name, data.branch, plural(data.openPrs, "open PR")].filter(Boolean).join(" · ") : product.name;
  return (
    <Page>
      <PageHeader title="Development" description={about} actions={data && <RangeMenu value={days} unit="days" options={periods} />} />
      <Dashboard>
        {linked ? <FreshRepo productId={product.id} fetchedAt={data?.fetchedAt ?? null} />
          : <ChartPanel title="Not connected yet"><ChartEmpty><Link href={settingsOf(product.slug, "GitHub repo")}>Add this product&apos;s GitHub repo</Link> to see its work here.</ChartEmpty></ChartPanel>}
        {data && <Charts data={data} now={now} days={days} />}
      </Dashboard>
    </Page>
  );
}
