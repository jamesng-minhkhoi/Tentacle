import "server-only";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { StaleNotice, ViewSwitch } from "@/components/shared";
import { Button, Link, Notice, Stack, Text } from "@/components/ui";
import { serviceLabel } from "@/lib/threads-limits";
import { settingsOf } from "@/lib/modules";
import type { Channel, Post, Product } from "@/lib/types";
import { withParam } from "@/lib/address";
import { formatAgo } from "@/lib/when";
import { getConnection, type BufferConnection } from "@/server/connections";
import { getProductBySlug, getSetting, listProductChannels } from "@/server/db/products";
import { queueLimit, syncPosts } from "@/server/posts";
import type { Params } from "./composer-data";
import { channelLabel, productZone } from "./groups";
import { RefreshOnce, UnsentNote } from "./sync-on-open";

export type ScreenProps = { params: Promise<{ product: string }>; searchParams: Promise<Params> };

/** What every publishing screen needs. */
export async function loadScreen({ params }: Pick<ScreenProps, "params">) {
  await connection();
  const product = await getProductBySlug((await params).product);
  if (!product) notFound();
  const [channels, buffer, synced] = await Promise.all([listProductChannels(product.id), getConnection(), getSetting("synced-at")]);
  return { product, channels, buffer, syncedAt: Number(synced) || null, zone: productZone(channels), now: Date.now(), home: `/p/${product.slug}/socials` };
}

let lastTry = 0;

/** Streams in after the screen, so Buffer never holds it up. One try a minute, whatever the outcome. */
async function syncChanged(shownAt: number | null) {
  if (Date.now() - lastTry < 60_000) return false;
  lastTry = Date.now();
  const { syncedAt, error } = await syncPosts();
  return Boolean(error) || syncedAt !== shownAt;
}

async function SyncNow({ shownAt }: { shownAt: number | null }) {
  return (await syncChanged(shownAt)) ? <RefreshOnce /> : null;
}

export const SyncOnOpen = ({ shownAt }: { shownAt: number | null }) => <><Suspense fallback={null}><SyncNow shownAt={shownAt} /></Suspense><UnsentNote /></>;

export const describe = (product: Product) => `${product.name} · Socials`;

export const NewPost = ({ home, from = `${home}/queue` }: { home: string; /** The page the composer opens over. */ from?: string }) =>
  <Button variant="primary" href={withParam(from, "compose", "new")}>+ New post</Button>;

/** The queue is one page with two views. */
export const QueueActions = ({ home, from }: { home: string; from?: string }) => (
  <>
    <ViewSwitch label="View" views={[{ label: "List", href: `${home}/queue`, current: !from }, { label: "Calendar", href: `${home}/calendar`, current: Boolean(from) }]} />
    <NewPost home={home} from={from} />
  </>
);

function channelNotes(channels: Channel[], waiting: Post[]) {
  return channels.flatMap((c) => {
    const name = channelLabel(c, channels);
    if (c.disconnected) return `${name} is disconnected. Reconnect it in Buffer, or its posts won't go out.`;
    if (c.queuePaused) return `The ${name} queue is paused in Buffer. Nothing goes out until you resume it there.`;
    if (waiting.filter((p) => p.channelId === c.id).length >= queueLimit) return `The ${serviceLabel(c.service)} queue is full (${queueLimit}). Remove a post or wait for one to go out.`;
    return [];
  });
}

/** Whatever is wrong with Buffer or a channel, in one place. Nothing at all when all is well. */
export function BufferNotes({ buffer, channels, waiting = [], now, zone, slug }: { slug: string; buffer: BufferConnection; channels: Channel[]; waiting?: Post[]; now: number; zone: string }) {
  const notes = channelNotes(channels, waiting);
  const settings = <Link href="/settings?open=API%20key">Open Settings</Link>;
  if (buffer.state === "connected" && channels.length && !notes.length) return null;
  return (
    <Stack gap={1}>
      {buffer.state === "not-connected" && <Notice><Text variant="small" tone="secondary">Buffer isn’t connected, so nothing can go out. {settings}</Text></Notice>}
      {buffer.state === "key-rejected" && <Notice><Text variant="small" tone="danger">{buffer.error ?? "Buffer didn’t accept the key."} {settings}</Text></Notice>}
      {buffer.state === "offline" && <StaleNotice lastSynced={buffer.checkedAt ? formatAgo(buffer.checkedAt, now, zone) : "earlier"} />}
      {buffer.state === "connected" && !channels.length && <Notice><Text variant="small" tone="secondary">No accounts for this product yet. <Link href={settingsOf(slug, "Accounts")}>Pick one</Link></Text></Notice>}
      {notes.map((text) => <Notice key={text}><Text variant="small" tone="danger">{text}</Text></Notice>)}
    </Stack>
  );
}
