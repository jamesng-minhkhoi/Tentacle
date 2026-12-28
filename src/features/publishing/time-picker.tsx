"use client";
import { useState } from "react";
import { FixFirst } from "@/components/shared";
import { Button, Input, Popover, PopoverRow, Stack, TextButton } from "@/components/ui";
import { dualTimeLabel, hoursLabel } from "@/lib/posting-hours";
import { isEvening, slotName, slotPart } from "@/lib/time-labels";
import { formatWhen, fromInputTime, localZone, toInputTime } from "@/lib/when";
import type { ComposerState } from "./use-composer";

type Props = { c: ComposerState; isPost: boolean; zone: string; now: number };
const shown = 3;

/** When the post goes out, in words. */
function whenLabel({ c: { when, times }, now, zone }: Props) {
  if (when.mode === "now") return "now";
  if (when.mode === "schedule") return when.dueAt ? formatWhen(when.dueAt, now, zone) : "at a time you pick";
  return times?.free.length ? formatWhen(times.free[0], now, zone) : "in the next free slot";
}

/** "18:30 in Madrid", only when the readers' clock differs from the owner's. */
function readerTime(at: number, ownerZone: string, readerZone?: string | null) {
  if (!readerZone || readerZone === ownerZone) return "";
  const label = dualTimeLabel(at, ownerZone, readerZone);
  return label.includes(" in ") ? label.split(", ").slice(1).join(", ") : "";
}

function slotDisplay(at: number, now: number, ownerZone: string, readerZone?: string | null) {
  return [slotName(at, now, ownerZone), readerTime(at, ownerZone, readerZone)].filter(Boolean).join(" · ");
}

/** The time in the footer is a button: free times first, then any other time. A taken time is never replaced quietly. */
export function TimePicker(props: Props) {
  const { c, isPost, zone, now } = props;
  const [open, setOpen] = useState(false);
  const [typing, setTyping] = useState(false);
  const { when, setWhen, times } = c;
  const { taken } = c.checks;
  const free = times?.free ?? [];
  const pick = (at: number) => { setWhen(!isPost && at === free[0] ? { mode: "queue" } : { mode: "schedule", dueAt: at }); setTyping(false); setOpen(false); };
  const next = taken && (free.find((at) => at > taken.at) ?? free.at(0));
  const rows = free.filter((at) => at !== next).slice(0, next ? 2 : shown);
  const typed = when.mode === "schedule" && when.dueAt ? when.dueAt : free[0];

  return (
    <Popover label="When it goes out" open={open} onOpenChange={(now_) => { setOpen(now_); if (!now_) setTyping(false); }} trigger={<TextButton>{whenLabel(props)}</TextButton>}>
      {taken && (
        <FixFirst title={`${formatWhen(taken.at, now, zone)} is taken`} actions={next !== undefined && <Button onClick={() => pick(next)}>Use {formatWhen(next, now, zone)}</Button>}>
          “{taken.title}” goes out then, and stays there.{next !== undefined && ` The next free slot is ${slotPart(next, now, zone)}.`}
        </FixFirst>
      )}
      <Stack gap={0}>
        {rows.map((at) => <PopoverRow key={at} note={isEvening(at, times?.readerZone ?? zone) ? "Free, evening" : "Free"} onClick={() => pick(at)}>{slotDisplay(at, now, zone, times?.readerZone)}</PopoverRow>)}
        {typing ? (
          <Input type="datetime-local" autoFocus aria-label={`Date and time in ${zone}`} min={toInputTime(now, zone)} defaultValue={typed ? toInputTime(typed, zone) : ""}
            onChange={(e) => setWhen({ mode: "schedule", dueAt: fromInputTime(e.target.value, zone) })} />
        ) : <PopoverRow note={zone === localZone() ? undefined : `${zone} time`} onClick={() => setTyping(true)}>Another time</PopoverRow>}
        {!isPost && <PopoverRow onClick={() => { setWhen({ mode: "now" }); setOpen(false); }}>Post now</PopoverRow>}
      </Stack>
    </Popover>
  );
}

function dualNote(at: number | null | undefined, ownerZone: string, otherZone: string | null | undefined) {
  const label = at ? readerTime(at, ownerZone, otherZone) : "";
  return label && `${label}.`;
}

/** The quiet line under a time that is fine. */
export function timeNote({ c: { when, times, selected }, zone }: Props) {
  if (when.mode === "now") return "You get 10 seconds to undo.";
  const at = when.mode === "schedule" ? when.dueAt : times?.free[0];
  const rule = times?.ruleHours ? `Rule: ${hoursLabel(times.ruleHours)}.` : "";
  const good = !rule && at && isEvening(at, zone) && selected.some((c) => c.service === "threads") ? "18:00 to 21:00 looks good for Threads so far." : "";
  return [when.mode === "queue" ? "Next free slot." : "", dualNote(at, zone, times?.readerZone), rule, good].filter(Boolean).join(" ");
}
