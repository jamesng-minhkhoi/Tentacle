"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PostVerdict, SentPost, type PostVerdictProps, type SentPostProps } from "@/components/shared";
import { Button } from "@/components/ui";

function useClose(backHref: string) {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  return { open, onClose: () => { setOpen(false); router.replace(backHref, { scroll: false }); } };
}

/** Opens over the calendar from its address, and closes back to the same month. */
export function SentDialog({ backHref, ...post }: SentPostProps & { backHref: string }) {
  return <SentPost {...post} {...useClose(backHref)} />;
}

/** The same post a few days later: how it did, and one next step. */
export function ResultDialog({ backHref, next, ...result }: PostVerdictProps & { backHref: string; next: { label: string; href: string } }) {
  return <PostVerdict {...result} {...useClose(backHref)} action={<Button variant="primary" href={next.href}>{next.label}</Button>} />;
}
