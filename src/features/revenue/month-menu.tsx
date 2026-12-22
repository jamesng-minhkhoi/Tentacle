"use client";
import { usePathname, useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { ChoiceMenu } from "@/components/shared";

const options = [{ value: "this", label: "This month" }, { value: "last", label: "Last month" }];

/** Keeps the month in the address, so Back and reload keep it too. */
export function MonthMenu({ value }: { value: "this" | "last" }) {
  const router = useRouter();
  const path = usePathname();
  const [, start] = useTransition();
  const [shown, setShown] = useOptimistic<string>(value);
  return <ChoiceMenu value={shown} options={options} onChange={(next) => start(() => { setShown(next); router.push(`${path}?month=${next}`, { scroll: false }); })} />;
}
