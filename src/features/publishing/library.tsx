import { EmptyState, Page, PageBody, PageHeader, PostGrid, PostTile, StatusChip } from "@/components/shared";
import { formatAgo, formatDateTime } from "@/lib/when";
import { listDrafts, listPosts } from "@/server/db/posts";
import { groupPosts, metricsText, titleOf } from "./groups";
import { BufferNotes, describe, loadScreen, NewPost, SyncOnOpen, type ScreenProps } from "./load";

export async function DraftsScreen(props: Pick<ScreenProps, "params">) {
  const { product, zone, now, home, syncedAt } = await loadScreen(props);
  const drafts = await listDrafts(product.id);
  return (
    <Page>
      <PageHeader title="Drafts" description={describe(product)} actions={<NewPost home={home} />} />
      <PageBody>
        {drafts.length ? (
          <PostGrid>
            {drafts.map((d) => (
              <PostTile key={d.id} href={`${home}/queue?draft=${d.id}`} media={d.media} text={d.caption} title={titleOf(d)}
                detail={[d.formatName, `edited ${formatAgo(d.updatedAt, now, zone)}`].filter(Boolean).join(" · ")} />
            ))}
          </PostGrid>
        ) : <EmptyState title="No drafts" muted="yet" description="Close a post before sending it and it waits here." />}
      </PageBody>
      <SyncOnOpen shownAt={syncedAt} />
    </Page>
  );
}

export async function SentScreen(props: Pick<ScreenProps, "params">) {
  const { product, channels, buffer, zone, now, home, syncedAt } = await loadScreen(props);
  const posts = await listPosts(product.id, ["published", "failed"]);
  const groups = groupPosts(posts, channels, { apart: true }).sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  return (
    <Page>
      <PageHeader title="Sent" description={describe(product)} />
      <BufferNotes buffer={buffer} channels={channels} now={now} zone={zone} slug={product.slug} />
      <PageBody>
        {groups.length ? (
          <PostGrid>
            {groups.map((g) => {
              const failed = g.state === "failed";
              const url = g.posts.find((p) => p.url)?.url;
              return (
                <PostTile key={`${g.id} ${g.state}`} href={failed ? `${home}/queue?post=${g.id}` : url ?? undefined} external={!failed} media={g.first.media} text={g.first.caption.trim() || "No words on this post. Open it to see the picture or video."} title={g.first.caption.trim() ? g.title : "Post without words"}
                  detail={[g.at === null ? null : formatDateTime(g.at, zone), g.channels].filter(Boolean).join(" · ")} dimmed={failed}
                  status={<StatusChip object="post" state={failed ? "failed" : "published"} />} numbers={failed ? undefined : metricsText(g.posts)} />
              );
            })}
          </PostGrid>
        ) : <EmptyState title="Nothing sent" muted="yet" description="Posts move here once they go out." />}
      </PageBody>
      <SyncOnOpen shownAt={syncedAt} />
    </Page>
  );
}
