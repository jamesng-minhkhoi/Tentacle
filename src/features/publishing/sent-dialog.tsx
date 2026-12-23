"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SentPost, type SentPostProps } from "@/components/shared";

/** Opens over the calendar from its address, and closes back to the same month. */
export function SentDialog({ backHref, ...post }: SentPostProps & { backHref: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  return <SentPost {...post} open={open} onClose={() => { setOpen(false); router.replace(backHref, { scroll: false }); }} />;
}
