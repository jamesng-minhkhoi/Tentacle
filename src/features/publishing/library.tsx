import { EmptyState, Page, PageBody, PageHeader, PostGrid, PostTile } from "@/components/shared";
import { languageName } from "@/lib/languages";
import { partsOf } from "@/lib/thread";
import { formatAgo } from "@/lib/when";
import { listDrafts } from "@/server/db/posts";
import { titleOf } from "./groups";
import { describe, loadScreen, NewPost, SyncOnOpen, type ScreenProps } from "./load";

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
              <PostTile key={d.id} href={`${home}/queue?draft=${d.id}`} media={d.media} text={d.caption} parts={partsOf(d).map((p) => p.text)} title={titleOf(d)}
                detail={[d.formatName, d.language && languageName(d.language), `edited ${formatAgo(d.updatedAt, now, zone)}`].filter(Boolean).join(" · ")} />
            ))}
          </PostGrid>
        ) : <EmptyState title="No drafts" muted="yet" description="Close a post before sending it and it waits here." />}
      </PageBody>
      <SyncOnOpen shownAt={syncedAt} />
    </Page>
  );
}
