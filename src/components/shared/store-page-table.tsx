import { Chip } from "@/components/ui";
import type { StorePageRow, StoreState } from "@/lib/store-page";

function StateChip({ state }: { state: StoreState }) {
  if (state === "base") return null;
  if (state === "translated") return <Chip tone="success" icon="check">Translated</Chip>;
  if (state === "own") return <Chip tone="success" icon="check">Its own</Chip>;
  if (state === "english") return <Chip tone="waiting">Still English</Chip>;
  if (state === "some-english") return <Chip tone="waiting">Some still English</Chip>;
  return <Chip tone="neutral">Not known</Chip>;
}

function shotsLabel(row: StorePageRow) {
  if (!row.screenshots.length) return "No store screenshots read";
  if (row.screenshotsState === "english") return `The first ${row.screenshots.length} store screenshots, still in English`;
  if (row.screenshotsState === "own") return `The first ${row.screenshots.length} store screenshots, made for this language`;
  if (row.screenshotsState === "some-english") return `The first ${row.screenshots.length} store screenshots, some still in English`;
  if (row.screenshotsState === "base") return `The first ${row.screenshots.length} store screenshots, in English`;
  return `The first ${row.screenshots.length} store screenshots`;
}

/** Shows each language's App Store name, description and first screenshots next to English. */
export function StorePageTable({ rows }: { rows: StorePageRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-left">
        <thead>
          <tr className="border-b border-border type-small text-secondary">
            <th scope="col" className="w-[14%] py-2.5 pr-4 font-normal">Language</th>
            <th scope="col" className="w-[32%] py-2.5 pr-4 font-normal">Name</th>
            <th scope="col" className="w-[20%] py-2.5 pr-4 font-normal">Description</th>
            <th scope="col" className="w-[34%] py-2.5 font-normal">Screenshots</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.language} className="border-b border-border last:border-b-0">
              <th scope="row" className="py-3 pr-4 align-middle type-body !font-medium text-primary">{row.label}</th>
              <td className="py-3 pr-4 align-middle">
                <div className="flex flex-col items-start gap-1.5">
                  {row.name && <span lang={row.language} className="type-body text-primary">{row.name}</span>}
                  <StateChip state={row.nameState} />
                </div>
              </td>
              <td className="py-3 pr-4 align-middle">
                <StateChip state={row.descriptionState} />
              </td>
              <td className="py-3 align-middle">
                <div className="flex items-center gap-3.5">
                  {row.screenshots.length > 0 && (
                    <div className="flex shrink-0 gap-1" role="img" aria-label={shotsLabel(row)}>
                      {row.screenshots.map((url) => (
                        // App Store thumbnails are already small external images.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={url}
                          src={url}
                          alt=""
                          width={38}
                          height={82}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="h-[82px] w-[38px] rounded-xs bg-muted object-cover shadow-[var(--shadow-hairline)]"
                        />
                      ))}
                    </div>
                  )}
                  <StateChip state={row.screenshotsState} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
