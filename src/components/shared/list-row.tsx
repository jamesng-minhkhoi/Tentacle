import { Children, type ReactNode } from "react";
import { Panel, Skeleton, SkeletonReveal, Text } from "@/components/ui";

type ListRowProps =
  | { leading?: ReactNode; title: string; meta?: string; status?: ReactNode; actions?: ReactNode; loading?: boolean }
  | { leading?: ReactNode; title?: string; meta?: string; status?: ReactNode; actions?: ReactNode; loading: true };

function ListRowSkeleton() {
  return (
    <div className="flex min-h-10 items-center gap-3">
      <Skeleton shape="avatar" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Skeleton shape="title" width="md" />
        <Skeleton shape="line" width="lg" />
      </div>
      <Skeleton shape="chip" />
    </div>
  );
}

export function List({
  children,
  loading,
  skeletonRows = 3,
  empty,
}: {
  children?: ReactNode;
  loading?: boolean;
  skeletonRows?: number;
  empty?: ReactNode;
}) {
  const isEmpty = !loading && Children.toArray(children).length === 0 && empty !== undefined;
  const skeleton = (
    <ul className="flex flex-col divide-y divide-border">
      {Array.from({ length: skeletonRows }, (_, i) => <ListRow key={i} loading />)}
    </ul>
  );

  return (
    <SkeletonReveal loading={loading} skeleton={skeleton}>
      {isEmpty ? (
        typeof empty === "string" ? <Panel><Text tone="secondary">{empty}</Text></Panel> : empty
      ) : (
        <ul className="flex flex-col divide-y divide-border">{children}</ul>
      )}
    </SkeletonReveal>
  );
}

export function ListRow({ leading, title = "", meta, status, actions, loading }: ListRowProps) {
  return (
    <li className="py-3">
      <SkeletonReveal loading={loading} skeleton={<ListRowSkeleton />}>
        <div className="flex min-h-10 flex-wrap items-center gap-3">
          {leading}
          <div className="min-w-0 flex-1 basis-40">
            <Text truncate>{title}</Text>
            {meta && <Text variant="small" tone="secondary" truncate>{meta}</Text>}
          </div>
          {status}
          {actions}
        </div>
      </SkeletonReveal>
    </li>
  );
}
