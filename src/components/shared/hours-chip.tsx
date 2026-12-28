"use client";
import { useState } from "react";
import { Button, Icon, Popover } from "@/components/ui";
import { checkPostingHours, hoursLabel, zoneCity } from "@/lib/posting-hours";
import type { PostingHours } from "@/lib/types";

const commonZones = [
  "America/New_York", "America/Los_Angeles", "America/Chicago", "America/Sao_Paulo",
  "Europe/London", "Europe/Paris", "Europe/Berlin", "Europe/Madrid",
  "Asia/Ho_Chi_Minh", "Asia/Bangkok", "Asia/Tokyo", "Asia/Seoul", "Asia/Shanghai", "Asia/Kolkata", "Australia/Sydney", "UTC",
];

/** Inputs for a posting time rule's hours and whose clock they use. */
export function HoursFields({ value, onChange }: { value: PostingHours; onChange: (next: PostingHours) => void }) {
  const known = value.zone === null || commonZones.includes(value.zone);
  const options = known ? commonZones : [value.zone as string, ...commonZones];
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1 type-caption text-secondary">
          From
          <input type="time" value={value.from} onChange={(e) => onChange({ ...value, from: e.target.value })}
            className="focus-ring h-9 rounded-full bg-canvas px-3 type-compact text-primary shadow-[var(--shadow-hairline)]" />
        </label>
        <label className="flex flex-col gap-1 type-caption text-secondary">
          To
          <input type="time" value={value.to} onChange={(e) => onChange({ ...value, to: e.target.value })}
            className="focus-ring h-9 rounded-full bg-canvas px-3 type-compact text-primary shadow-[var(--shadow-hairline)]" />
        </label>
      </div>
      <label className="flex flex-col gap-1 type-caption text-secondary">
        Whose time
        <select value={value.zone ?? ""} onChange={(e) => onChange({ ...value, zone: e.target.value || null })}
          className="focus-ring h-9 rounded-full bg-canvas px-3 type-compact text-primary shadow-[var(--shadow-hairline)]">
          <option value="">Reader’s time</option>
          {options.map((z) => <option key={z} value={z}>{zoneCity(z)} ({z})</option>)}
        </select>
      </label>
    </div>
  );
}

/** Shows a posting time rule's hours chip ("6 to 9 pm, reader's time") and lets you edit or clear it. */
export function HoursChip({ hours, onChange }: { hours: PostingHours; onChange: (next: PostingHours | null) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<PostingHours>(hours);
  const valid = checkPostingHours(draft);
  const save = () => {
    if (!valid) return;
    onChange(valid);
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={(next) => { setOpen(next); if (next) setDraft(hours); }} label="Posting hours" size="panel" sideOffset={8}
      trigger={
        <button type="button" aria-label={`Posting hours: ${hoursLabel(hours)}`}
          className="focus-ring inline-flex min-h-6 max-w-full items-center gap-1 rounded-full bg-neutral-bg px-2.5 type-caption !leading-4 !font-medium text-neutral hover:bg-muted">
          <Icon name="clock" size="sm" />
          <span className="min-w-0 truncate">{hoursLabel(hours)}</span>
        </button>
      }>
      <div className="type-label text-primary">Posting hours</div>
      <HoursFields value={draft} onChange={setDraft} />
      {!valid && <p className="type-caption text-danger">Start and end times must be different.</p>}
      <div className="flex items-center justify-between gap-2">
        <Button variant="quiet" size="sm" onClick={() => { onChange(null); setOpen(false); }}>Remove hours</Button>
        <Button variant="primary" size="sm" disabled={!valid} onClick={save}>Save</Button>
      </div>
    </Popover>
  );
}
