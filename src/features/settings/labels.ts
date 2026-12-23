import type { FoundIcons } from "@/lib/product-icon";
import type { IconName } from "@/components/ui";
import type { StateOf } from "@/lib/ontology";
import type { Channel } from "@/lib/types";
import type { BufferConnection } from "@/server/connections";
import type { SourceState } from "@/server/search";

export const sourceLabels: Record<SourceState, StateOf<"connection">> = { connected: "connected", "key-rejected": "key rejected", offline: "offline" };
export const bufferLabels: Record<BufferConnection["state"], StateOf<"connection">> = { ...sourceLabels, "not-connected": "not connected" };

export const keychain = "Stored in your macOS Keychain";
/** The row on the shared Settings that holds the Polar token. */
export const tokenRow = "Access token";
/** The row on the shared Settings that every product's Google sign-in needs first. */
export const clientRow = "Client ID and secret";

const icons: Record<string, IconName> = { threads: "threads", twitter: "x", linkedin: "linkedin" };
export const serviceIcon = (service: string): IconName => icons[service] ?? "account";

const handles = ["threads", "twitter", "instagram", "tiktok"];
export const channelName = ({ service, name, displayName }: Pick<Channel, "service" | "name" | "displayName">) => (handles.includes(service) ? `@${name.replace(/^@/, "")}` : displayName || name);

const addYours = "Add your own as PNG, JPG or WebP.";
const leftOut = { placeholder: "Only the Expo placeholder was found in the folder", blank: "Only a blank icon was found in the folder" };
export function iconNote({ pictures, skipped }: FoundIcons, chosen: boolean) {
  if (pictures.length) return `Found in the product's folder. ${addYours}`;
  if (!skipped) return `No icon was found in the product's folder. ${addYours}`;
  return `${leftOut[skipped]}${chosen ? "" : ", so Tentacle uses the first letter"}. ${addYours}`;
}
