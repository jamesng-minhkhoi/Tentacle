"use client";
import { useRef, useState, type ReactNode } from "react";
import { Button, Input, Notice, Text } from "@/components/ui";

export function ConnectionList({ children }: { children: ReactNode }) {
  return <div className="flex w-full max-w-[720px] flex-col gap-8">{children}</div>;
}

function Title({ title, description }: { title: string; description: string }) {
  return (
    <div className="min-w-0">
      <h2 className="type-subheading !leading-[1.45] text-primary">{title}</h2>
      <p className="type-small !leading-[1.45] text-secondary">{description}</p>
    </div>
  );
}

export function ConnectionCard({ title, description, status, children }: { title: string; description: string; status?: ReactNode; children?: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-lg bg-surface p-6">
      <div className="flex items-center justify-between gap-4"><Title title={title} description={description} />{status}</div>
      {children}
    </section>
  );
}

const hidden = "••••••••••••••••";

/** Takes a secret and forgets it once saved. `stored` only means one exists; its value never reaches this page. */
export function KeyForm({ label, stored, saving, error, onSave }: {
  label: string; stored: boolean; saving: boolean; error: string | null;
  /** Resolves true when the key was accepted. */
  onSave: (key: string) => Promise<boolean>;
}) {
  const [key, setKey] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const submit = async () => {
    if (!key.trim()) return input.current?.focus();
    if (await onSave(key)) setKey("");
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <div className="grid grid-cols-[1fr_auto] gap-x-2 gap-y-4">
      <label className="contents">
        <span className="col-span-2 type-label !leading-4 text-primary">{label}</span>
        <Input ref={input} type="password" autoComplete="off" value={key} disabled={saving} placeholder={stored ? hidden : "Paste your key"} onChange={(e) => setKey(e.target.value)} />
      </label>
      <Button type="submit" variant={stored ? "secondary" : "primary"} loading={saving}>{stored ? "Replace" : "Connect"}</Button>
      </div>
      <Notice open={Boolean(error)}><div role="alert" className="pt-4"><Text variant="small" tone="danger">{error ?? ""}</Text></div></Notice>
    </form>
  );
}

export function ChannelSection({ title, description, action, children }: { title: string; description: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="flex items-center justify-between gap-4"><Title title={title} description={description} />{action}</div>
      <ul>{children}</ul>
    </section>
  );
}

const marks: Record<string, string> = { threads: "@", twitter: "X", linkedin: "in", instagram: "ig", tiktok: "tt", facebook: "f", youtube: "yt", bluesky: "b", mastodon: "m", pinterest: "p" };

export function ChannelRow({ service, name, meta, status, action }: { service: string; name: string; meta: string; status?: ReactNode; action: ReactNode }) {
  return (
    <li className="flex items-center gap-3.5 border-b border-border px-1 py-4">
      <span aria-hidden className={`inline-flex size-9 shrink-0 items-center justify-center rounded-full type-lead !font-medium text-on-accent ${service === "linkedin" ? "bg-brand-linkedin" : "bg-primary"}`}>
        {marks[service] ?? service.charAt(0).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate type-body !leading-[1.45] text-primary">{name}</p>
        <p className="type-small !leading-[1.45] text-secondary">{meta}</p>
      </div>
      {status}
      {action}
    </li>
  );
}
