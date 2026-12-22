import type { ReactNode } from "react";
import { Heading, Skeleton, SkeletonReveal, Text } from "@/components/ui";

type SectionProps =
  | { title: string; description?: string; children: ReactNode; loading?: boolean }
  | { title?: string; description?: string; children?: ReactNode; loading: true };

function SectionSkeleton({ hasDescription }: { hasDescription: boolean }) {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div className="flex flex-col gap-1">
        <Skeleton shape="subheading" />
        {hasDescription && <Skeleton shape="line" width="lg" />}
      </div>
      <Skeleton shape="block" />
    </div>
  );
}

export function Section({ title = "", description, children, loading }: SectionProps) {
  return (
    <section>
      <SkeletonReveal loading={loading} skeleton={<SectionSkeleton hasDescription={Boolean(description)} />}>
        <div className="flex min-w-0 flex-col gap-6">
          <div className="flex flex-col gap-1">
            <Heading size="subheading">{title}</Heading>
            {description && <Text variant="small" tone="secondary">{description}</Text>}
          </div>
          {children}
        </div>
      </SkeletonReveal>
    </section>
  );
}
