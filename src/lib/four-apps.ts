/** The "Four apps I use" picture: three real apps the owner picks, and their own product, never first. */
export type FoundApp = { id: string; name: string; maker: string; /** Apple's address for the icon. */ icon: string };
/** `file` is the icon, saved on this Mac. */
export type PickedApp = { id: string; name: string; file: string };
export const places = [2, 3, 4] as const;
export type Place = (typeof places)[number];
export type FourApps = { picks: PickedApp[]; place: Place; line: string };

export const appsNeeded = 3;
export const maxAppLine = 80;
/** True whatever apps are picked: they only say these are apps the owner uses. */
export const appLines = [
  "4 apps that help me get through a day of building",
  "4 apps I use every day, in no order",
  "my phone, in 4 apps",
  "4 apps I open before lunch",
];
export const nextLine = (line: string) => appLines[(appLines.indexOf(line) + 1) % appLines.length];
export const emptyApps: FourApps = { picks: [], place: 3, line: appLines[0] };

/** "Notion: Notes, Tasks, AI" is Notion on a phone, so it is Notion here. */
export const shortName = (name: string) => name.split(/\s*[:|–—]\s*|\s+-\s+/)[0].trim().slice(0, 30) || name.slice(0, 30);

/** The four tiles in reading order. Missing picks stay empty. */
export function tiles<T>(picks: T[], own: T, place: Place): (T | null)[] {
  const three = Array.from({ length: appsNeeded }, (_, i) => picks[i] ?? null);
  return [...three.slice(0, place - 1), own, ...three.slice(place - 1)];
}

/** Only Apple's own picture servers, so a made-up address can't make Tentacle fetch anything else. */
export function isAppleIcon(address: string): boolean {
  try {
    const url = new URL(address);
    return url.protocol === "https:" && url.hostname.endsWith(".mzstatic.com");
  } catch { return false; }
}
