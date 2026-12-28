"use client";
import type { ReactNode } from "react";
import { Button, Icon, Link, PostThumb, ProductAvatar } from "@/components/ui";
import { channelLabels, channelNames, type ChannelName } from "@/lib/channels";
import { postExamples } from "@/lib/composer";
import { languageName } from "@/lib/languages";
import { countText, textLimit } from "@/lib/threads-limits";
import type { Format, FormatPart, MediaItem } from "@/lib/types";
import { ViewSwitch } from "./view-switch";

type Destination = (channel: ChannelName, library: boolean, id?: string) => string;

export function Workbench({ channel, library, product, href, languageControl, action, children }: {
  channel: ChannelName; library: boolean; product: string; href: Destination; languageControl?: ReactNode; action?: ReactNode; children: ReactNode;
}) {
  return (
    <div className="flex min-h-full flex-col">
      <header className="flex flex-wrap items-center gap-4 px-4 pt-6 pb-5 sm:px-8">
        <div className="mr-2 min-w-0 wrap-anywhere">
          <h1 className="type-heading">Formats</h1>
          <div className="type-small !leading-4.5 text-secondary">{product} · Socials</div>
        </div>
        <ViewSwitch compact label="Formats view" views={[
          { label: "Formats", href: href(channel, false), current: !library },
          { label: "Writing rules", href: href(channel, true), current: library },
        ]} />
        <nav aria-label="Channel" className="flex flex-wrap gap-1">
          {channelNames.map(ch => (
            <Link key={ch} href={href(ch, library)} unstyled aria-current={ch === channel ? "page" : undefined} aria-label={channelLabels[ch]}
              className={`focus-ring flex h-9 min-w-9 items-center justify-center gap-2 rounded-full type-label ${ch === channel ? "bg-primary px-3.5 text-canvas" : "bg-surface text-neutral hover:bg-muted"}`}>
              <Icon name={ch} />{ch === channel && channelLabels[ch]}
            </Link>
          ))}
        </nav>
        {languageControl}
        <div className="ml-auto max-w-full [&>a]:!px-5 [&>a]:!text-[14px] [&>a]:!leading-5">{action}</div>
      </header>
      <div className={library ? "flex flex-col gap-8 px-4 pb-8 sm:px-8" :
        "grid flex-1 grid-cols-1 gap-4 px-4 pb-6 sm:px-6 min-[1100px]:grid-cols-[min(19vw,264px)_minmax(0,1fr)_min(24.2vw,348px)]"}>
        {children}
      </div>
    </div>
  );
}

function Thumbnail({ format }: { format: Format }) {
  const line = "block h-1 rounded-xs bg-display-muted";
  return (
    <span aria-hidden className="flex h-13 w-11 shrink-0 flex-col justify-center gap-1.25 rounded-sm border border-border bg-canvas px-1.5">
      {format.channel === "youtube" ? <span className="self-center text-display-muted"><Icon name="play" size="sm" /></span> : <>
        <span className={`${line} w-9/10`} />
        {format.type === "apps" ? <span className="mt-0.75 flex gap-0.75">{[1,2,3,4].map(n => <span key={n} className="size-1.5 rounded-xs bg-chart-4" />)}</span>
          : format.hasImage ? <span className="h-4.5 rounded-xs bg-border" />
          : format.type === "thread" ? <>
            <span className="h-1 w-7/10 rounded-xs bg-dashed" /><span className="h-1 w-3/4 rounded-xs bg-dashed" /><span className="h-1 w-5/9 rounded-xs bg-dashed" />
          </> : <span className={`${line} w-3/5`} />}
      </>}
    </span>
  );
}

export function FormatList({ rows, current, onCreate, creating, children }: {
  rows: { format: Format; reason: string; href: string }[]; current?: string; onCreate: () => void; creating: boolean; children?: ReactNode;
}) {
  return (
    <aside className="flex min-w-0 flex-col gap-0.5 rounded-lg bg-surface p-2.5">
      {rows.map(({ format, reason, href }) => {
        const limited = format.languages?.length ? (format.languages.length === 1 ? `Only ${languageName(format.languages[0])}` : `Only ${format.languages.length} languages`) : null;
        return (
          <Link key={format.id} href={href} unstyled aria-current={current === format.id ? "page" : undefined}
            className="focus-ring flex items-center gap-3 rounded-md p-2.5 hover:bg-canvas aria-[current=page]:bg-canvas aria-[current=page]:shadow-[var(--shadow-hairline)]">
            <Thumbnail format={format} />
            <span className="min-w-0 wrap-anywhere">
              <span className={`block type-compact !leading-[19px] ${current === format.id ? "!font-medium" : ""}`}>{format.name}</span>
              {limited ? (
                <span className="mt-0.5 flex items-center gap-1 type-caption !leading-4 text-secondary">
                  <Icon name="language" size="sm" /><span className="min-w-0 truncate">{limited}</span>
                </span>
              ) : (
                <span className="block type-caption !leading-4 text-secondary">{reason}</span>
              )}
            </span>
          </Link>
        );
      })}
      <button className="focus-ring mt-2 flex h-11 items-center justify-center gap-2 rounded-full border-[1.5px] border-dashed border-dashed-button type-label text-neutral hover:bg-canvas"
        disabled={creating} onClick={onCreate}><Icon name="plus" />New format</button>
      {children}
    </aside>
  );
}

type PreviewProps = {
  parts: FormatPart[]; channel: ChannelName; product: string; icon?: string | null; image?: MediaItem | null;
  language?: string; hasExample?: boolean; writingExample?: boolean; onWriteExample?: () => void;
};

function PostExample({ parts, product, icon, image }: PreviewProps) {
  return parts.map((p, i) => (
    <div key={p.id} className="flex gap-3">
      <div className="flex flex-col items-center gap-1.5">
        <div className="flex size-9 items-center justify-center overflow-hidden rounded-full"><ProductAvatar name={product} icon={icon} /></div>
        {i < parts.length - 1 && <span className="w-0.5 flex-1 bg-border" />}
      </div>
      <div className={`min-w-0 flex-1 wrap-anywhere ${i < parts.length - 1 ? "pb-4.5" : ""}`}>
        <div className="type-compact !leading-4.5 !font-medium">{product}</div>
        <div className="mt-0.5 type-compact !leading-5 whitespace-pre-line text-ink">{p.example || p.label}</div>
        {!i && image && <div className="mt-2 aspect-square overflow-hidden rounded-thumb"><PostThumb size="fill" media={image} /></div>}
        <div aria-hidden className="mt-2.5 flex gap-3.5 text-secondary">
          <Icon name="heart" /><Icon name="comment" /><Icon name="repost" /><Icon name="send" />
        </div>
      </div>
    </div>
  ));
}

export function ExamplePreview(props: PreviewProps) {
  const { channel, product, language, hasExample, writingExample, onWriteExample } = props;
  const parts = postExamples(props.parts, true);
  const title = parts.filter(p => p.place === "Title").map(p => p.example).join(" ");
  const limit = textLimit(channel);
  const count = `${parts.length} ${parts.length === 1 ? "part" : "parts"}`;
  const langName = language ? languageName(language) : null;
  const missingExample = Boolean(language && language !== "en" && hasExample === false);
  const heading = missingExample ? "Preview, in English for now" : langName ? `Preview, with example words in ${langName}` : "Preview, with example words";
  return (
    <aside className="flex min-w-0 flex-col gap-3 rounded-lg bg-surface p-4 type-caption !leading-4 text-secondary">
      {heading}
      <div className="rounded-card bg-canvas p-4 text-primary shadow-[var(--shadow-hairline)]">
        {channel === "youtube" ? (
          <div className="flex h-[390px] flex-col justify-between overflow-y-auto rounded-thumb bg-primary p-3.5 wrap-anywhere text-canvas">
            Short
            <span className="self-center"><Icon name="play" size="video" /></span>
            <div><div className="type-compact !leading-[19px] !font-medium">{title}</div><div className="text-dashed">{"@"}{product}</div></div>
          </div>
        ) : <PostExample {...props} parts={parts} />}
      </div>
      {missingExample && onWriteExample ? (
        <div className="flex flex-col items-start gap-2.5 pt-1">
          <span className="type-caption text-secondary">No {langName} example yet.</span>
          <Button size="sm" loading={writingExample} onClick={onWriteExample}>Write one in {langName}</Button>
        </div>
      ) : (
        channel === "youtube" ? `Title · ${Array.from(title).length} of 100` :
          limit ? `${count} · ${countText(channel, parts[0].example)} of ${limit} in part 1` : count
      )}
    </aside>
  );
}
