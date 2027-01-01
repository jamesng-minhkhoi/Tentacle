import "server-only";
import { canThread } from "@/lib/thread";
import { serviceLabel } from "@/lib/threads-limits";
import type { Channel } from "@/lib/types";
import { UserError } from "@/server/action";
import { channelLabelOf } from "@/server/batches";
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

const matches = (c: Channel, value: string) =>
  [c.id, c.service, serviceLabel(c.service), c.name, c.displayName, channelLabelOf(c)].some((name) => same(name, value));

/** Channels by service or account name. Without any, the product's Threads channel, or else its first one. */
export function pickChannels(channels: Channel[], wanted: string[]): Channel[] {
  const names = channels.map(channelLabelOf).join(", ") || "none, assign one in the product's Settings";
  if (!wanted.length) {
    const usable = channels.filter((c) => !c.disconnected);
    return [usable.find((c) => c.service === "threads") ?? usable[0]].filter((c) => c !== undefined);
  }
  const found = wanted.flatMap((value) => {
    const hits = channels.filter((c) => matches(c, value));
    if (!hits.length) throw new UserError(`This product has no channel called “${value}”. Channels: ${names}.`);
    return hits;
  });
  return [...new Set(found)];
}

export const cannotThread = (channels: Channel[]) => channels.filter((c) => !canThread(c.service)).map((c) => c.id);
