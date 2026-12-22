"use client";
import { useState, type ReactElement } from "react";
import { Button, Dialog, Notice, Text } from "@/components/ui";
import { isThenable } from "./async";

export function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel,
  onConfirm,
  danger,
  open: controlledOpen,
  onOpenChange,
}: {
  trigger?: ReactElement;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void | Promise<void>;
  danger?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = controlledOpen !== undefined ? controlledOpen : uncontrolledOpen;
  const setOpen = (next: boolean) => {
    if (pending && !next) return;
    if (!next) setError(null);
    setUncontrolledOpen(next);
    onOpenChange?.(next);
  };

  const handleConfirm = async () => {
    if (pending) return;
    setError(null);
    try {
      const result: unknown = onConfirm();
      if (isThenable(result)) {
        setPending(true);
        await result;
      }
      setPending(false);
      setUncontrolledOpen(false);
      onOpenChange?.(false);
    } catch (err) {
      setPending(false);
      setError(err instanceof Error && err.message ? err.message : "Something went wrong. Try again.");
    }
  };

  return (
    <Dialog
      trigger={trigger}
      title={title}
      description={description}
      open={open}
      onOpenChange={setOpen}
      footer={
        <>
          <Button disabled={pending} onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant={danger ? "danger" : "primary"} loading={pending} onClick={handleConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <Notice open={Boolean(error)}>
        <div role={error ? "alert" : undefined}>
          <Text variant="small" tone="danger">{error ?? ""}</Text>
        </div>
      </Notice>
    </Dialog>
  );
}
