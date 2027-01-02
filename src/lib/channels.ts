export const channelNames = ["threads", "reddit", "x", "youtube", "linkedin", "facebook"] as const;
export type ChannelName = (typeof channelNames)[number];

export const channelLabels: Record<ChannelName, string> = {
  threads: "Threads",
  reddit: "Reddit",
  linkedin: "LinkedIn",
  youtube: "YouTube",
  facebook: "Facebook Groups",
  x: "X",
};

export const isChannelName = (value: unknown): value is ChannelName =>
  typeof value === "string" && Object.hasOwn(channelLabels, value);

export const parseChannel = (value: string | string[] | undefined): ChannelName => {
  const first = Array.isArray(value) ? value[0] : value;
  return isChannelName(first) ? first : "threads";
};

/** Parts that belong to one channel. Tone can optionally be limited to one channel. */
export const isChannelPart = (part: string): boolean => part === "hook" || part === "rule" || part === "place";

export function checkChannelForPart(part: string, channel: unknown): { ok: true; channel: ChannelName | null } | { ok: false; error: string } {
  if ((part === "voice" || part === "voice-example") && isChannelName(channel)) return { ok: true, channel };
  if (isChannelPart(part)) {
    return isChannelName(channel) ? { ok: true, channel } : { ok: false, error: "Choose a channel for this." };
  }
  return channel === null || channel === undefined ? { ok: true, channel: null } : { ok: false, error: "This applies to every channel." };
}
