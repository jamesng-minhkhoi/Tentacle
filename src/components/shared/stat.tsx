import { Panel, Skeleton, SkeletonReveal, SubtleNumber, Text } from "@/components/ui";

type StatProps =
  | { label: string; value: string; meta?: string; loading?: boolean; unavailable?: boolean }
  | { label: string; value?: string; meta?: string; loading: true; unavailable?: boolean }
  | { label: string; value?: string; meta?: string; loading?: boolean; unavailable: true };

function StatSkeleton({ showMeta }: { showMeta: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton shape="line" width="sm" />
      <Skeleton shape="heading" width="md" />
      {showMeta && <Skeleton shape="line" width="sm" />}
    </div>
  );
}

export function Stat({ label, value = "", meta, loading, unavailable }: StatProps) {
  const metaText = unavailable ? (meta ?? "Unavailable") : meta;
  return (
    <Panel>
      <SkeletonReveal loading={loading} skeleton={<StatSkeleton showMeta={Boolean(metaText)} />}>
        <div className="flex flex-col gap-2">
          <Text variant="small" tone="secondary">{label}</Text>
          {unavailable ? (
            <p className="type-heading tabular-nums text-secondary" aria-label="Unavailable">—</p>
          ) : (
            <p className="type-heading tabular-nums text-primary">
              <SubtleNumber value={value} />
            </p>
          )}
          {metaText && <Text variant="small" tone="secondary">{metaText}</Text>}
        </div>
      </SkeletonReveal>
    </Panel>
  );
}
