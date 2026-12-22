"use client";
import { useState, type ReactNode } from "react";
import { Button, Heading, Notice, Panel, Skeleton, Text } from "@/components/ui";
import { isThenable } from "./async";

export function EmptyState({ title, muted, description, action }: { title: string; muted?: string; description?: string; action?: ReactNode }) {
  return (
    <Panel size="lg">
      <div className="t-stagger mx-auto flex max-w-lg flex-col items-center gap-6 text-center">
        <div className="t-stagger-line t-stagger-line--1">
          <Heading size="title" muted={muted} serif>{title}</Heading>
        </div>
        {description && (
          <div className="t-stagger-line t-stagger-line--2">
            <Text tone="secondary">{description}</Text>
          </div>
        )}
        {action && (
          <div className={description ? "t-stagger-line t-stagger-line--3" : "t-stagger-line t-stagger-line--2"}>
            {action}
          </div>
        )}
      </div>
    </Panel>
  );
}

export function ErrorState({
  title,
  description,
  onRetry,
  retrying,
}: {
  title: string;
  description: string;
  onRetry: () => void | Promise<void>;
  retrying?: boolean;
}) {
  const [internalRetrying, setInternalRetrying] = useState(false);
  const activeRetrying = Boolean(retrying || internalRetrying);

  const handleRetry = async () => {
    if (activeRetrying) return;
    try {
      const result: unknown = onRetry();
      if (isThenable(result)) {
        setInternalRetrying(true);
        await result;
      }
    } finally {
      setInternalRetrying(false);
    }
  };

  return (
    <Panel>
      <div role="alert" className="flex flex-col items-start gap-4">
        <div className="flex flex-col gap-1">
          <Text tone="danger">{title}</Text>
          <Text variant="small" tone="secondary">{description}</Text>
        </div>
        <Button icon="retry" loading={activeRetrying} onClick={handleRetry}>Retry</Button>
      </div>
    </Panel>
  );
}

export function LoadingState({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-5">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton shape="avatar" />
          <div className="flex flex-1 flex-col gap-2"><Skeleton /><Skeleton /></div>
        </div>
      ))}
    </div>
  );
}

export function StaleNotice({ lastSynced, visible = true }: { lastSynced: string; visible?: boolean }) {
  return (
    <Notice open={visible}>
      <Text variant="small" tone="secondary">Showing data from {lastSynced}. Couldn’t refresh.</Text>
    </Notice>
  );
}
