"use client";
import {
  BarList, ChangeChart, ChannelRow, ChannelSection, ChartEmpty, ChartPanel, ChartRows, ChoiceMenu, ColumnChart, ConnectionCard, CheckRow, ConnectionList, Dashboard, DashboardRow, FixRow, FixRows, FormStack, Funnel, HeatGrid, KeyForm, KeysForm, LineChart, PostRow,
  ProductRow, ProductRows, Section, SeriesChart, SidebarButton, StatusChip, Timeline, TimelineItem, TrendStat,
} from "@/components/shared";
import { Button, Field, Input, Stack, toast } from "@/components/ui";

const views = [2100, 2400, 2200, 3000, 2800, 3500, 9200, 7100, 5000, 4200, 4600, 3900, 4400, 7600].map((value, i) => ({ label: `Dec ${i + 4}`, value }));
const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const heat = [1, 2, 3].map((row) => days.map((_, i) => ((row + i) % 4 === 0 ? { value: null, text: "no posts" } : { value: row * (i + 1), text: `${row * (i + 1)} views` })));

export function OverviewTab() {
  return (
    <Stack gap={12}>
      <Section title="Overview charts" description="Unknown is a dash, never zero. Point at a chart, or focus it and use the arrow keys.">
        <Dashboard>
          <DashboardRow split="stats">
            <TrendStat label="Views, 7 days" value="41.3K" note="+38% vs last week" tone="up" points={[1, 1, 2, 4, 3, 5, 7, 10]} />
            <TrendStat label="Posts, 7 days" value="9" note="3 fewer than last week" tone="down" points={[1, 4, 6, 9, 7]} />
            <TrendStat label="Views per post" value={null} note="No numbers from Buffer yet" />
            <TrendStat label="MRR" value={null} note="Not connected" />
          </DashboardRow>
          <DashboardRow split="wider">
            <ChartPanel title="Views per day" note="LineChart"><LineChart unit="Views per day" points={views} /></ChartPanel>
            <ChartPanel title="Views by channel" note="BarList"><BarList bars={[{ label: "Threads", value: 214, text: "21.4K" }, { label: "X", value: 26, text: "2.6K", hint: "only 2 posts" }, { label: "TikTok", value: null, text: "No views reported" }]} /></ChartPanel>
          </DashboardRow>
          <DashboardRow split="even">
            <ChartPanel title="Best time to post" note="HeatGrid"><HeatGrid columns={days} rows={["9am", "12pm", "7pm"]} cells={heat} summary="Average views by day and hour" less="fewer views" more="more" /></ChartPanel>
            <ChartPanel title="From a post to a paying user" note="Funnel"><Funnel steps={[{ label: "Views", value: "41.3K" }, { label: "Signups", value: null, note: "Not connected" }]} /></ChartPanel>
          </DashboardRow>
          <DashboardRow split="even">
            <ChartPanel title="Signups per day" note="LineChart, empty"><LineChart unit="Signups" lines={2} points={views} empty="Not connected" /></ChartPanel>
            <ChartPanel title="Going out next" note="PostRow, ChartEmpty">
              <ChartRows><PostRow text="I run 4 products alone" title="I run 4 products alone" meta="Today 18:30" /></ChartRows>
              <ChartEmpty>Nothing in the queue</ChartEmpty>
            </ChartPanel>
          </DashboardRow>
          <DashboardRow split="wider">
            <ChartPanel title="PRs merged per week" note="ColumnChart"><ColumnChart unit="PRs merged per week" columns={[6, 9, 7, 12, 10, 15, 13, 18, 16, 21, 17, 23].map((value, i) => ({ label: `Week ${i + 1}`, value }))} /></ChartPanel>
            <ChartPanel title="What shipped" note="Timeline"><Timeline><TimelineItem title="Format bank" meta="Today · v0.4" /><TimelineItem title="Buffer connection" meta="Dec 14 · v0.3" /></Timeline></ChartPanel>
          </DashboardRow>
          <DashboardRow split="even">
            <ChartPanel title="What changed this month" note="ChangeChart"><ChangeChart rows={[
              { label: "Start of month", from: 0, to: 1178, text: "$1,178", kind: "total" }, { label: "New customers", from: 1178, to: 1374, text: "+$196", kind: "add" },
              { label: "Churned", from: 1374, to: 1282, text: "−$92", kind: "subtract" }, { label: "Today", from: 0, to: 1282, text: "$1,282", kind: "total" }]} /></ChartPanel>
            <ChartPanel title="MRR by product" note="SeriesChart"><SeriesChart unit="MRR by product" labels={["Dec 1", "Dec 8", "Dec 15"]} series={[{ name: "Octofy", color: "blue", values: [900, 1100, 1320] }, { name: "Side project", color: "orange", values: [null, 480, 540] }]} /></ChartPanel>
          </DashboardRow>
          <DashboardRow split="wider">
            <ChartPanel title="Fix next" note="FixRows, FixRow"><FixRows><FixRow title="Rewrite the title of “How to schedule posts”" reason="Google · shown 4,100 times, clicked 0.6%" action={<Button size="sm">See draft</Button>} /><FixRow title="Bring example.com back online" reason="Website · answers 500" /></FixRows></ChartPanel>
            <ChartPanel title="Can AI read your site?" note="CheckRow"><ChartRows><CheckRow state="good" title="AI crawlers are allowed in" meta="ChatGPT, Claude" /><CheckRow state="bad" title="Pages load without JavaScript" meta="31 of 42" /><CheckRow state="unknown" title="Is llms.txt still true?" meta="Not compared yet" /></ChartRows></ChartPanel>
          </DashboardRow>
          <ChartPanel title="Products">
            <ProductRows><ProductRow href="/design-system" name="Side project" revenue="MRR not connected" activity="5 posts this week" points={[1, 1, 2, 2, 3]} color="orange" /></ProductRows>
          </ChartPanel>
        </Dashboard>
      </Section>
      <Section title="Connections">
        <ConnectionList>
          <ConnectionCard title="Buffer" description="Publishes your posts, also when this Mac is off" status={<StatusChip object="connection" state="connected" />}>
            <KeyForm label="API key" stored saving={false} error={null} onSave={async () => true} />
          </ConnectionCard>
          <ConnectionCard title="Buffer" description="Rejected key" status={<StatusChip object="connection" state="key rejected" />}>
            <KeyForm label="API key" stored={false} saving={false} error="Buffer didn't accept this key." onSave={async () => false} />
          </ConnectionCard>
          <ConnectionCard title="App Store" description="Several values" status={<StatusChip object="connection" state="not connected" />}>
            <KeysForm fields={[{ name: "id", label: "Key ID" }, { name: "vendor", label: "Vendor number", optional: true }, { name: "key", label: "Private key", secret: true }]} stored={false} saving={false} error={null} onSave={async () => true} />
          </ConnectionCard>
          <ChannelSection title="Which channel belongs to which product" description="New accounts you add in Buffer show up here">
            <ChannelRow service="threads" name="@tentacle" meta="Threads" action={<ChoiceMenu value="a" options={[{ value: "a", label: "Tentacle" }, { value: "none", label: "No product" }]} onChange={() => toast.show("Changed")} />} />
          </ChannelSection>
        </ConnectionList>
      </Section>
      <Section title="Sidebar action and form">
        <Stack gap={4} align="start">
          <SidebarButton icon="plus" onClick={() => toast.show("New product")}>New product</SidebarButton>
          <FormStack onSubmit={() => toast.show("Saved")} actions={<Button type="submit" variant="primary">Rename</Button>}><Field label="Name"><Input defaultValue="Tentacle" /></Field></FormStack>
        </Stack>
      </Section>
    </Stack>
  );
}
