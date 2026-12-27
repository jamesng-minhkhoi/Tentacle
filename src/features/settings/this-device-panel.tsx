"use client";
import { useTransition } from "react";
import { SettingsPanel } from "@/components/shared";
import { Button, toast } from "@/components/ui";
import { signOut } from "@/features/access";

/** Shown only when Tentacle is opened from outside the Mac. */
export function ThisDevicePanel() {
  const [leaving, start] = useTransition();
  const leave = () => start(async () => {
    const result = await signOut().catch(() => ({ ok: false as const, error: "Couldn't reach Tentacle. Try again." }));
    if (result.ok) window.location.replace("/sign-in");
    else toast.error("Couldn't sign out", result.error);
  });
  return (
    <SettingsPanel
      icon="lock"
      title="This device"
      description="You're signed in from outside your Mac"
      action={<Button loading={leaving} onClick={leave}>Sign out</Button>}
    />
  );
}
