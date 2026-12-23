"use client";
import { useState } from "react";
import {
  EmptyState,
  List,
  ListRow,
  PageHeader,
  Section,
  Stat,
  StatusChip,
} from "@/components/shared";
import {
  Button,
  Checkbox,
  Field,
  Grid,
  IconButton,
  Inline,
  Input,
  Menu,
  Panel,
  ProductAvatar,
  Select,
  Stack,
  Switch,
  Tabs,
  Text,
  Textarea,
  toast,
} from "@/components/ui";
import { AsyncAndShellStates } from "./states-async";

function FormAndActionStates() {
  const [controlsLoading, setControlsLoading] = useState(true);
  const [indeterminate, setIndeterminate] = useState(true);
  const [checked, setChecked] = useState(false);

  return (
    <Stack gap={12}>
      <Section title="Interactive controls" description="Loading controls expose aria-busy, swap icons cleanly, and block repeat activation.">
        <Stack gap={6}>
          <Inline gap={3}>
            <Button onClick={() => setControlsLoading((v) => !v)}>
              {controlsLoading ? "Stop loading" : "Simulate loading"}
            </Button>
            <IconButton icon="pencil" label="Edit draft" loading={controlsLoading} />
            <Menu
              trigger={<Button icon="more">Menu states</Button>}
              items={[
                { label: "Syncing item", icon: "retry", loading: controlsLoading, onSelect: () => toast.show("Synced") },
                { label: "Edit", icon: "pencil", onSelect: () => toast.show("Edited") },
              ]}
            />
            <Menu trigger={<Button variant="quiet">Empty menu</Button>} items={[]} />
          </Inline>
          <Grid cols={2} gap={6}>
            <Field label="Loading input">
              <Input icon="search" defaultValue="tentacle.example" loading={controlsLoading} />
            </Field>
            <Field label="Read-only input" hint="Visibly distinct surface without disabling contrast.">
              <Input defaultValue="https://tentacle.example" readOnly />
            </Field>
            <Field label="Loading textarea">
              <Textarea defaultValue="Drafting weekly launch notes…" loading={controlsLoading} />
            </Field>
            <Field label="Read-only textarea">
              <Textarea defaultValue="Read-only release summary." readOnly />
            </Field>
            <Field label="Loading select">
              <Select
                loading={controlsLoading}
                defaultValue="balanced"
                options={[{ value: "saver", label: "Saver" }, { value: "balanced", label: "Balanced" }]}
              />
            </Field>
            <Field label="Empty select">
              <Select options={[]} placeholder="No models available" />
            </Field>
          </Grid>
        </Stack>
      </Section>

      <Section title="Toggles and tabs" description="Pending switches, indeterminate or invalid checkboxes, and disabled tabs.">
        <Stack gap={6}>
          <Grid cols={2} gap={6}>
            <Switch label="Auto-publish (pending save)" defaultChecked loading={controlsLoading} />
            <Checkbox label="Include SEO articles (loading)" defaultChecked loading={controlsLoading} />
            <Stack gap={2}>
              <Checkbox
                label="Select all channels"
                checked={checked}
                indeterminate={indeterminate}
                onCheckedChange={(next) => {
                  setIndeterminate(false);
                  setChecked(next);
                }}
              />
              <Inline>
                <Button variant="quiet" onClick={() => setIndeterminate((v) => !v)}>
                  {indeterminate ? "Clear indeterminate" : "Set indeterminate"}
                </Button>
              </Inline>
            </Stack>
            <Field label="Publishing terms" error="Confirm before scheduling outward posts">
              <Checkbox label="I reviewed the outward post" />
            </Field>
          </Grid>
          <Tabs
            label="Tab states"
            items={[
              { value: "ready", label: "Ready", content: <Panel><Text>Active panel transitions horizontally on change.</Text></Panel> },
              { value: "history", label: "History", content: <Panel><Text>Second tab panel with smooth directional reveal.</Text></Panel> },
              { value: "locked", label: "Unavailable", disabled: true, content: <Panel><Text>Disabled</Text></Panel> },
            ]}
          />
        </Stack>
      </Section>
    </Stack>
  );
}

function SkeletonAndEmptyStates() {
  const [loading, setLoading] = useState(true);
  const [emptyList, setEmptyList] = useState(false);

  return (
    <Stack gap={12}>
      <Section title="Skeleton reveal" description="Cross-fades from dimension-matched skeletons to loaded content.">
        <Stack gap={6}>
          <Inline gap={3}>
            <Button variant="primary" onClick={() => setLoading((v) => !v)}>
              {loading ? "Reveal content" : "Show skeletons"}
            </Button>
            <Button onClick={() => setEmptyList((v) => !v)}>
              {emptyList ? "Show list rows" : "Show empty list"}
            </Button>
          </Inline>
          <Inline gap={4}>
            <ProductAvatar name="Tentacle" size="sm" loading={loading} />
            <ProductAvatar name="Tentacle" size="md" loading={loading} />
            <ProductAvatar name="Tentacle" size="lg" loading={loading} />
            <StatusChip object="post" state="published" loading={loading} />
          </Inline>
          <Grid cols={3} gap={4}>
            <Stat label="MRR" value="$2,400" meta="Last 30 days" loading={loading} />
            <Stat label="Costs" value="$48" meta="Last 30 days" loading={loading} />
            <Stat label="Conversion" unavailable />
          </Grid>
          <PageHeader
            title="Weekly growth"
            description="Drafts and scheduled posts for Tentacle."
            actions={<Button variant="primary">New draft</Button>}
            loading={loading}
          />
          <PageHeader title="Settings" trail={[{ label: "Tentacle", href: "/design-system" }, { label: "Settings" }]} loading={loading} />
          <Section title="Recent activity" description="Posts queued this week." loading={loading}>
            <Panel><Text>Loaded section content replaces the skeleton in place.</Text></Panel>
          </Section>
          <List
            loading={loading}
            skeletonRows={2}
            empty={emptyList ? <EmptyState title="no items" muted="nothing queued" description="Drafts appear here once generated." /> : undefined}
          >
            {emptyList ? null : (
              <>
                <ListRow leading={<ProductAvatar name="Tentacle" />} title="Weekly launch notes" meta="Friday at 9:00" status={<StatusChip object="post" state="scheduled" />} />
                <ListRow leading={<ProductAvatar name="Demo" />} title="Changelog summary" meta="Draft" status={<StatusChip object="draft" state="draft" />} />
              </>
            )}
          </List>
        </Stack>
      </Section>
    </Stack>
  );
}

export function StatesTab() {
  return (
    <Stack gap={12}>
      <FormAndActionStates />
      <SkeletonAndEmptyStates />
      <AsyncAndShellStates />
    </Stack>
  );
}
