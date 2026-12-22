const localHost = /^(127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/;

/** This app can post as its owner, so it only answers its own pages: no other host name, no other site. */
export function isLocalRequest({ host, origin, write }: { host: string | null; origin: string | null; write: boolean }) {
  if (!host || !localHost.test(host)) return false;
  if (origin) return origin === `http://${host}`;
  return !write;
}
