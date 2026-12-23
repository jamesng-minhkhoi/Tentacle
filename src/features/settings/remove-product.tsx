"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button, Inline, toast } from "@/components/ui";
import type { Result } from "@/lib/types";
import { lost } from "./use-save";

export function RemoveProduct({ id, name, home, queued, onRemove }: { id: string; name: string; home: string; queued: boolean; onRemove: (id: string, removed: boolean) => Promise<Result<void>> }) {
  const router = useRouter();
  const [removing, start] = useTransition();
  const putBack = async () => {
    const result = await onRemove(id, false).catch(() => lost);
    if (result.ok) router.push(home);
    else toast.error(result.error);
  };
  // Leave first: this page stops existing the moment the product is removed.
  const remove = () => start(async () => {
    router.push("/");
    const result = await onRemove(id, true).catch(() => lost);
    if (!result.ok) return void toast.error(result.error);
    toast.undo({ title: `${name} removed`, description: queued ? "Posts already in Buffer still go out" : "Its folder is untouched", onUndo: () => void putBack() });
  });
  return <Inline><Button variant="quiet" icon="trash" loading={removing} onClick={remove}>{`Remove ${name} from Tentacle`}</Button></Inline>;
}
