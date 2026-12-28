"use client";
import { useState } from "react";
import {
  AutoSaveField, BarList, ChangeChart, ChartEmpty, ChartKey, ChartPanel, ChartRows, ChoiceMenu, ColumnChart, CheckRow, Dashboard, DashboardRow, FixRow, FixRows, FormStack, Funnel, HeatGrid, IconPicker, KeyForm, KeysForm, LineChart, PostRow,
  ProductRow, ProductRows, Section, SeriesChart, SettingsList, SettingsPanel, SettingsRow, SidebarButton, StatusChip, StorePageTable, Timeline, TimelineItem, TrendStat,
} from "@/components/shared";
import { Button, Field, Input, ProductAvatar, Stack, Switch, toast } from "@/components/ui";

const views = [2100, 2400, 2200, 3000, 2800, 3500, 9200, 7100, 5000, 4200, 4600, 3900, 4400, 7600].map((value, i) => ({ label: `Dec ${i + 4}`, value }));
const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const heat = [1, 2, 3].map((row) => days.map((_, i) => ((row + i) % 4 === 0 ? { value: null, text: "no posts" } : { value: row * (i + 1), text: `${row * (i + 1)} views` })));

export function OverviewTab() {
  const [mobile, setMobile] = useState(true);
  const [icon, setIcon] = useState<string>("symbol:rocket");
  return (
    <Stack gap={12}>
      <Section title="Overview charts" description="Unknown is a dash, never zero. Point at a chart, or focus it and use the arrow keys.">
        <Dashboard>
          <DashboardRow split="stats">
            <TrendStat label="Views, 7 days" value="41.3K" note="+38% vs last week" tone="up" points={[1, 1, 2, 4, 3, 5, 7, 10]} />
            <TrendStat label="Posts, 7 days" value="9" note="3 fewer than last week" tone="down" points={[1, 4, 6, 9, 7]} />
            <TrendStat label="Views per post" value={null} note="No numbers from Buffer yet" />
            <TrendStat label="MRR" value={null} note="Not connected" />
            <ChartPanel title="Views per day" note="LineChart"><LineChart unit="Views per day" points={views} /></ChartPanel>
            <ChartPanel title="Views by channel" note="BarList"><BarList bars={[{ label: "Threads", value: 214, text: "21.4K" }, { label: "X", value: 26, text: "2.6K", hint: "only 2 posts" }, { label: "TikTok", value: null, text: "No views reported" }]} /></ChartPanel>
            <ChartPanel title="Best time to post" note="HeatGrid"><HeatGrid columns={days} rows={["9am", "12pm", "7pm"]} cells={heat} summary="Average views by day and hour" less="fewer views" more="more" /></ChartPanel>
            <ChartPanel title="From a post to a paying user" note="Funnel"><Funnel steps={[{ label: "Views", value: "41.3K" }, { label: "Signups", value: null, note: "Not connected" }]} /></ChartPanel>
            <ChartPanel title="Signups per day" note="LineChart, empty"><LineChart unit="Signups" lines={2} points={views} empty="Not connected" /></ChartPanel>
            <ChartPanel title="Going out next" note="PostRow, ChartEmpty">
              <ChartRows><PostRow text="I run 4 products alone" title="I run 4 products alone" meta="Today 18:30" /></ChartRows>
              <ChartEmpty>Nothing in the queue</ChartEmpty>
            </ChartPanel>
            <ChartPanel title="PRs merged per week" note="ColumnChart"><ColumnChart unit="PRs merged per week" columns={[6, 9, 7, 12, 10, 15, 13, 18, 16, 21, 17, 23].map((value, i) => ({ label: `Week ${i + 1}`, value }))} /></ChartPanel>
            <ChartPanel title="Revenue per month" note={<ChartKey items={[{ label: "Subscriptions", color: "blue" }, { label: "One-time", color: "light" }]} />}>
              <ColumnChart money unit="Revenue per month" height={170} topName="one-time" columns={[{ label: "Oct", value: 660, top: 240 }, { label: "Nov", value: 1390, top: 510 }, { label: "Dec", value: 1716, top: 414 }]} />
            </ChartPanel>
            <ChartPanel title="What shipped" note="Timeline"><Timeline><TimelineItem title="Format bank" meta="Today · v0.4" /><TimelineItem title="Buffer connection" meta="Dec 14 · v0.3" /></Timeline></ChartPanel>
            <ChartPanel title="What changed this month" note="ChangeChart"><ChangeChart rows={[
              { label: "Start of month", from: 0, to: 1178, text: "$1,178", kind: "total" }, { label: "New customers", from: 1178, to: 1374, text: "+$196", kind: "add" },
              { label: "Churned", from: 1374, to: 1282, text: "−$92", kind: "subtract" }, { label: "Today", from: 0, to: 1282, text: "$1,282", kind: "total" }]} /></ChartPanel>
            <ChartPanel title="MRR by product" note="SeriesChart"><SeriesChart unit="MRR by product" labels={["Dec 1", "Dec 8", "Dec 15"]} series={[{ name: "Octofy", color: "blue", values: [900, 1100, 1320] }, { name: "Side project", color: "orange", values: [null, 480, 540] }]} /></ChartPanel>
            <ChartPanel title="Fix next" note="FixRows, FixRow"><FixRows><FixRow title="Rewrite the title of “How to schedule posts”" reason="Google · shown 4,100 times, clicked 0.6%" action={<Button size="sm">See draft</Button>} /><FixRow title="Bring example.com back online" reason="Website · answers 500" /></FixRows></ChartPanel>
            <ChartPanel title="Can AI read your site?" note="CheckRow"><ChartRows><CheckRow state="good" title="AI crawlers are allowed in" meta="ChatGPT, Claude" /><CheckRow state="bad" title="Pages load without JavaScript" meta="31 of 42" /><CheckRow state="unknown" title="Is llms.txt still true?" meta="Not compared yet" /></ChartRows></ChartPanel>
            <ChartPanel title="Products">
              <ProductRows><ProductRow href="/design-system" name="Side project" revenue="MRR not connected" activity="5 posts this week" points={[1, 1, 2, 2, 3]} color="orange" /></ProductRows>
            </ChartPanel>
            <ChartPanel title="Store page by language" note="StorePageTable">
              <StorePageTable rows={[
                { language: "en", label: "English", name: "Sample: Notes", nameState: "base", descriptionState: "base", screenshots: [], screenshotCount: 0, screenshotsState: "base", problem: null },
                { language: "vi", label: "Vietnamese", name: "Sample: Ghi chú", nameState: "translated", descriptionState: "translated", screenshots: [], screenshotCount: 0, screenshotsState: "english", problem: null },
                { language: "ja", label: "Japanese", name: null, nameState: "unknown", descriptionState: "unknown", screenshots: [], screenshotCount: 0, screenshotsState: "unknown", problem: null },
              ]} />
            </ChartPanel>
          </DashboardRow>
        </Dashboard>
      </Section>
      <Section title="Settings" description="Rows show the current value and open to change it, one at a time. A module that is off keeps its first line.">
        <SettingsList openAt="API key">
          <SettingsPanel icon="buffer" title="Buffer" description="Publishes your posts, also when this Mac is off" action={<StatusChip object="connection" state="connected" />}>
            <SettingsRow icon="key" name="API key" value="Stored in your macOS Keychain"><KeyForm label="API key" stored={false} saving={false} error="Buffer didn't accept this key." onSave={async () => false} /></SettingsRow>
            <SettingsRow icon="image" name="Icon" status={<ProductAvatar name="Tentacle" icon={icon} size="sm" />}>
              <IconPicker name="Tentacle" value={icon} pictures={[]} note="IconPicker: each pick saves at once" problem="That file is a PDF. Use a PNG, JPG or WebP." onPick={setIcon} onAdd={() => undefined} />
            </SettingsRow>
            <SettingsRow icon="threads" name="@tentacle" value="Threads · Tentacle" />
            <SettingsRow icon="linkedin" name="Tentacle" value="LinkedIn · Reconnect it in Buffer" status={<StatusChip object="channel" state="disconnected" />} />
          </SettingsPanel>
          <SettingsPanel icon="phone" title="Mobile app" description="App Store and Google Play" off={!mobile} action={<Switch quiet label="Mobile app" checked={mobile} onCheckedChange={setMobile} />}>
            <SettingsRow icon="app-store" name="App Store" value="Installs, reviews, keywords" status={<StatusChip object="connection" state="not connected" />}>
              <KeysForm fields={[{ name: "id", label: "Key ID" }, { name: "vendor", label: "Vendor number", optional: true }, { name: "key", label: "Private key", secret: true }]} stored={false} saving={false} error={null} onSave={async () => true} />
            </SettingsRow>
            <SettingsRow icon="link" name="Address" value="example.com"><AutoSaveField label="Address" hint="AutoSaveField: saves when you leave it" value="example.com" onSave={async (value) => (value.includes(".") ? null : "Enter the website's address, like example.com.")} /></SettingsRow>
          </SettingsPanel>
        </SettingsList>
        <ChoiceMenu value="dec" options={[{ value: "dec", label: "December 2026" }, { value: "nov", label: "November 2026" }]} onChange={() => undefined} />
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
