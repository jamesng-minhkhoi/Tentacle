"use client";
import { useTransition } from "react";
import { ChartEmpty, ChartRows, CheckRow } from "@/components/shared";
import { Button, toast } from "@/components/ui";
import { plural } from "@/lib/days";
import { formatDateTime, localZone } from "@/lib/when";
import { compareClaims } from "./actions";
import type { Check } from "./summary";

type Llms = { claims: number; checkedAt: number | null };

function llmsRow({ claims, checkedAt }: Llms): Check {
  if (checkedAt === null) return { title: "Is llms.txt still true?", meta: "Not compared with the product yet", state: "unknown" };
  if (claims) return { title: "llms.txt has something untrue", meta: `${plural(claims, "line")} to correct`, state: "bad" };
  return { title: "llms.txt matches the product", meta: `Compared ${formatDateTime(checkedAt, localZone())}`, state: "good" };
}

/** Comparing uses the Claude subscription, so it only runs when asked. */
export function SiteChecks({ productId, checks, llms, down, hasSite }: { productId: string; checks: Check[]; llms: Llms | null; down: boolean; hasSite: boolean }) {
  const [comparing, start] = useTransition();
  const compare = () => start(async () => {
    const result = await compareClaims(productId).catch(() => ({ ok: false as const, error: "Couldn't reach Tentacle. Check that it is still running." }));
    if (!result.ok) return void toast.error("llms.txt wasn't checked", result.error);
    toast.success("llms.txt checked", result.data ? `${plural(result.data, "line")} to correct, added to Fix next` : "Nothing untrue found");
  });
  if (!hasSite) return <ChartEmpty>This product has no website.</ChartEmpty>;
  return (
    <ChartRows>
      {down && <CheckRow state="bad" title="Your website is down" meta="AI can't read it either. The other checks run when it's back" />}
      {!down && !checks.length && <CheckRow state="unknown" title="Reading your pages" meta="The first time takes up to a minute" />}
      {checks.slice(0, 2).map((c) => <CheckRow key={c.title} {...c} />)}
      {llms && <CheckRow {...llmsRow(llms)} action={<Button size="sm" loading={comparing} onClick={compare}>{llms.checkedAt === null ? "Compare" : "Check again"}</Button>} />}
      {checks.slice(2).map((c) => <CheckRow key={c.title} {...c} />)}
    </ChartRows>
  );
}
