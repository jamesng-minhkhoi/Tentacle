"use client";
import { useState } from "react";
import { CenteredPage, ConfirmDialog, EmptyState, ErrorState, List, ListRow, LoadingState, PageHeader, Section, StaleNotice, Stat, StatusChip } from "@/components/shared";
import { Button, Checkbox, Container, Dialog, Field, Grid, Heading, Icon, IconButton, iconNames, Inline, Input, Link, Menu, Panel, ProductAvatar, Select, Separator, Spinner, Stack, Switch, Tabs, Text, Textarea, Tooltip, toast } from "@/components/ui";
import { states, type StateOf, type StatefulObject } from "@/lib/ontology";
import { MemoryTab } from "./memory-tab";
import { OverviewTab } from "./overview-tab";
import { PublishingTab } from "./publishing-tab";
import { RemixTab } from "./remix-tab";
import { StatesTab } from "./states-tab";

const objects = Object.keys(states) as StatefulObject[];

function Primitives() {
  return (
    <Stack gap={12}>
      <Section title="Type">
        <Stack gap={3}>
          <Heading size="display" serif muted="second clause">Display headline</Heading>
          <Heading size="title">Title</Heading>
          <Heading>Heading</Heading>
          <Text variant="subheading">Subheading</Text>
          <Text>Body text. Tiếng Việt có dấu.</Text>
          <Text variant="small" tone="secondary">Small secondary text</Text>
          <Text>Inline <Link href="/">link</Link></Text>
        </Stack>
      </Section>
      <Section title="Buttons">
        <Inline gap={3}>
          <Button variant="primary" trailingIcon="arrow-right">Primary</Button>
          <Button icon="plus">Secondary</Button>
          <Button variant="quiet">Quiet</Button>
          <Button variant="danger" icon="trash">Danger</Button>
          <Button loading>Loading</Button>
          <Button disabled>Disabled</Button>
          <Tooltip label="Edit draft"><IconButton icon="pencil" label="Edit draft" /></Tooltip>
        </Inline>
      </Section>
      <Section title="Icons" description="Radix Icons and Phosphor, the same sets reception.sh uses.">
        <Grid cols={4} gap={3}>
          {iconNames.map((name) => <Inline key={name} gap={3}><Icon name={name} size="lg" /><Text variant="small" tone="secondary">{name}</Text></Inline>)}
        </Grid>
      </Section>
      <Section title="Form">
        <Grid cols={2} gap={6}>
          <Field label="Product name" hint="Shown in the sidebar"><Input placeholder="Tentacle" /></Field>
          <Field label="Site URL" error="Enter a full URL, starting with https://"><Input icon="search" defaultValue="tentacle" /></Field>
          <Field label="Model"><Select options={[{ value: "saver", label: "Saver" }, { value: "balanced", label: "Balanced" }, { value: "best", label: "Best" }]} /></Field>
          <Field label="How should it write?"><Textarea placeholder="Short and friendly" /></Field>
          <Switch label="Asks you first" defaultChecked />
          <Checkbox label="Include SEO articles" defaultChecked />
        </Grid>
      </Section>
      <Section title="Overlays">
        <Inline gap={3}>
          <Dialog trigger={<Button>Open dialog</Button>} title="New product" description="Give it a name to start.">
            <Field label="Name"><Input /></Field>
          </Dialog>
          <ConfirmDialog danger trigger={<Button>Open confirm</Button>} title="Discard this draft?" description="This can’t be undone." confirmLabel="Discard" onConfirm={() => toast.show("Draft discarded")} />
          <Menu trigger={<IconButton icon="more" label="More actions" />} items={[
            { label: "Edit", icon: "pencil", onSelect: () => toast.show("Edit") },
            { label: "Discard", icon: "trash", danger: true, onSelect: () => toast.show("Discard") },
          ]} />
          <Button onClick={() => toast.show("Post scheduled", "Friday at 9:00")}>Show toast</Button>
        </Inline>
      </Section>
      <Section title="Surfaces and indicators">
        <Stack gap={4}>
          <Panel><Text>A panel groups content without a border.</Text></Panel>
          <Separator />
          <Inline gap={3}>
            <ProductAvatar name="Tentacle" size="sm" /><ProductAvatar name="Tentacle" /><ProductAvatar name="Tentacle" size="lg" /><ProductAvatar icon="symbol:paw" size="sm" /><ProductAvatar icon="symbol:rocket" size="lg" />
            <Spinner />
          </Inline>
        </Stack>
      </Section>
    </Stack>
  );
}

function Shared() {
  return (
    <Stack gap={12}>
      <Section title="StatusChip" description="Every state in the ontology. Tone and glyph are not choosable.">
        <Stack gap={3}>
          {objects.map((object) => (
            <Inline key={object}>
              {Object.keys(states[object]).map((state) => <StatusChip key={state} object={object} state={state as StateOf<typeof object>} />)}
            </Inline>
          ))}
        </Stack>
      </Section>
      <Section title="ListRow">
        <List>
          <ListRow leading={<ProductAvatar name="Tentacle" />} title="Weekly launch notes" meta="Every Friday at 9:00" status={<StatusChip object="autopilot" state="on" />} />
          <ListRow leading={<ProductAvatar name="Demo" />} title="A very long post title that should truncate instead of pushing the status chip off the row" meta="Sample content" status={<StatusChip object="post" state="awaiting approval" />} />
        </List>
      </Section>
      <Section title="Stat" description="Placeholder values.">
        <Grid><Stat label="MRR" value="$0" meta="Sample" /><Stat label="One-off sales" value="$0" meta="Sample" /><Stat label="Costs" value="$0" meta="Sample" /></Grid>
      </Section>
      <Section title="EmptyState">
        <EmptyState title="no drafts yet" muted="let’s write one" description="Generated posts and articles land here." />
      </Section>
      <Section title="LoadingState"><LoadingState rows={2} /></Section>
      <Section title="ErrorState and StaleNotice">
        <Stack>
          <ErrorState title="Couldn’t load revenue" description="The provider didn’t respond. Try again in a minute." onRetry={() => toast.show("Retrying")} />
          <StaleNotice lastSynced="Dec 16, 09:00" />
        </Stack>
      </Section>
      <Section title="CenteredPage" description="Centers one focused panel when there is no sidebar.">
        <CenteredPage compact><Panel><Text>Centered content</Text></Panel></CenteredPage>
      </Section>
    </Stack>
  );
}

const statValues = ["$1,240", "$1,295", "$980", "$12", "$2,400"];
const postStates: StateOf<"post">[] = ["awaiting approval", "scheduled", "published", "failed"];

function Motion() {
  const [statIndex, setStatIndex] = useState(0);
  const [stateIndex, setStateIndex] = useState(0);
  const [fieldError, setFieldError] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [emptyKey, setEmptyKey] = useState(0);

  return (
    <Stack gap={12}>
      <Section title="Stat value" description="Cross-fades changed digits on update without animating on first mount.">
        <Stack gap={4}>
          <Grid cols={3}>
            <Stat label="MRR" value={statValues[statIndex]} meta="Sample revenue" />
          </Grid>
          <Inline>
            <Button onClick={() => setStatIndex((i) => (i + 1) % statValues.length)}>Change Stat value</Button>
          </Inline>
        </Stack>
      </Section>
      <Section title="StatusChip" description="Soft cross-blur and width ease when state changes.">
        <Inline gap={4}>
          <StatusChip object="post" state={postStates[stateIndex]} />
          <Button onClick={() => setStateIndex((i) => (i + 1) % postStates.length)}>Change StatusChip state</Button>
        </Inline>
      </Section>
      <Section title="Field error" description="Shakes once when error appears or changes, never on first mount.">
        <Stack gap={4}>
          <Grid cols={2}>
            <Field label="Site URL" hint="Include https://" error={fieldError}>
              <Input icon="search" defaultValue="tentacle" />
            </Field>
          </Grid>
          <Inline>
            <Button
              onClick={() =>
                setFieldError((err) =>
                  err === "Enter a full URL, starting with https://"
                    ? "That domain isn’t reachable"
                    : "Enter a full URL, starting with https://",
                )
              }
            >
              Trigger Field error
            </Button>
            <Button variant="quiet" onClick={() => setFieldError(undefined)}>Clear error</Button>
          </Inline>
        </Stack>
      </Section>
      <Section title="Button loading" description="Cross-fades icon and spinner in the same slot.">
        <Inline gap={3}>
          <Button variant="primary" icon="sparkles" loading={loading}>Save changes</Button>
          <Button onClick={() => setLoading((v) => !v)}>{loading ? "Stop loading" : "Toggle loading"}</Button>
        </Inline>
      </Section>
      <Section title="EmptyState" description="Staggered entrance of heading, description, and action on mount.">
        <Stack gap={4}>
          <Inline>
            <Button onClick={() => setEmptyKey((k) => k + 1)}>Remount EmptyState</Button>
          </Inline>
          <EmptyState
            key={emptyKey}
            title="no drafts yet"
            muted="let’s write one"
            description="Generated posts and articles land here."
            action={<Button variant="primary">New draft</Button>}
          />
        </Stack>
      </Section>
    </Stack>
  );
}

export function DesignSystemGallery() {
  return (
    <Container>
      <Stack gap={10}>
        <PageHeader title="Design system" description="Everything a screen is allowed to be built from." actions={<Button href="/" icon="arrow-left">Back</Button>} />
        <Tabs label="Component layers" items={[
          { value: "primitives", label: "Primitives", content: <Primitives /> },
          { value: "shared", label: "Shared", content: <Shared /> },
          { value: "motion", label: "Motion", content: <Motion /> },
          { value: "states", label: "States", content: <StatesTab /> },
          { value: "overview", label: "Charts", content: <OverviewTab /> },
          { value: "publishing", label: "Publishing", content: <PublishingTab /> },
          { value: "memory", label: "Assets and knowledge", content: <MemoryTab /> },
          { value: "remix", label: "Remix", content: <RemixTab /> },
        ]} />
      </Stack>
    </Container>
  );
}
