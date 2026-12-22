/** Buffer's service ids, as people know them. */
const services: Record<string, string> = {
  threads: "Threads", twitter: "X", linkedin: "LinkedIn", instagram: "Instagram", tiktok: "TikTok", facebook: "Facebook", youtube: "YouTube",
  bluesky: "Bluesky", mastodon: "Mastodon", pinterest: "Pinterest", googlebusiness: "Google Business",
};
export const serviceLabel = (service: string) => services[service] ?? service.charAt(0).toUpperCase() + service.slice(1);
