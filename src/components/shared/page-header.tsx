import type { ReactNode } from "react";
import { Heading, Skeleton, SkeletonReveal, Text } from "@/components/ui";

type PageHeaderProps =
  | { title: string; description?: string; actions?: ReactNode; loading?: boolean }
  | { title?: string; description?: string; actions?: ReactNode; loading: true };

function PageHeaderSkeleton({ hasDescription, hasActions }: { hasDescription: boolean; hasActions: boolean }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-2">
        <Skeleton shape="heading" width="lg" />
        {hasDescription && <Skeleton shape="line" width="lg" />}
      </div>
      {hasActions && <Skeleton shape="button" />}
    </div>
  );
}

export function PageHeader({ title = "", description, actions, loading }: PageHeaderProps) {
  return (
    <header>
      <SkeletonReveal
        loading={loading}
        skeleton={<PageHeaderSkeleton hasDescription={Boolean(description)} hasActions={Boolean(actions)} />}
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex min-w-0 flex-col gap-1.5">
            <Heading level={1}>{title}</Heading>
            {description && <Text tone="secondary">{description}</Text>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      </SkeletonReveal>
    </header>
  );
}
