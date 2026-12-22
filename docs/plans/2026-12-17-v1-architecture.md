# Plan: v1 architecture and implementation

Status: **Draft, awaiting approval.** Nothing here is built until I approve it and ask for a phase.

[Vision](../vision.md) · [PRD](../prd/README.md) · [Growth](../prd/growth/requirements.md) · [Content generation](../prd/growth/content-generation/requirements.md) · [Design](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp)

## What v1 is
On my Mac, for one product at a time: connect Buffer, keep the product's assets and voice, remix a Threads post by picking 1 of 3, and queue it. Then see what's going out and what worked.

Not in v1: workflows, Home inbox, Development, Revenue, SEO, video, TikTok slideshows, AI-generated images, a background daemon.

## Shape

```mermaid
flowchart LR
    subgraph Mac
        UI["Screens<br/>src/app + src/features"] --> S["Server layer<br/>src/server"]
        S --> DB[("SQLite<br/>+ media files")]
        S --> A["TextAgent<br/>claude -p"]
        S --> R["Renderer<br/>template → PNG"]
        S --> P["Publisher<br/>Buffer adapter"]
        S --> K["Keychain<br/>API key"]
    end
    P -->|"upload media, create post"| B["Buffer"]
    B -->|"at the scheduled time"| T["Threads"]
    B -->|"status, daily metrics"| P
```

One Next.js app on `127.0.0.1`. No separate backend, no daemon: Buffer owns the timer, so posts go out with the Mac off, and Tentacle syncs when it's open.

## Decisions

| Topic | Choice | Why | Rejected |
|---|---|---|---|
| App | The existing Next.js 16 app, Server Actions for writes | Already set up, one process | Separate API server |
| Data | SQLite through one driver that works on Node (app) and Bun (tests); `@libsql/client` is the candidate, confirmed in phase 0 | `node:sqlite` does not exist in Bun 1.3.13 (checked 2026-12-17), `bun:sqlite` does not exist in Node | Postgres; JSON files |
| Where data lives | `~/Library/Application Support/Tentacle/` (database, assets, renders) | The repo is public. Nothing personal can be committed by accident | A `data/` folder in the repo |
| Secrets | macOS Keychain, read server-side only | Already decided | `.env` |
| Writing | `TextAgent` interface, first adapter is headless Claude Code (`claude -p`) with JSON output | Uses the subscription I already pay for; Codex can be a second adapter later | Paid model API |
| Post images | HTML/JSX templates rendered locally to PNG (`next/og` first, confirmed in phase 0) | Real assets + text, free, and the preview is the exact file that gets posted | Image generation |
| Media delivery | Upload to Buffer at queue time (`uploads.buffer.com`) | Buffer hosts it. No S3, R2 or public URL of our own | Our own bucket |
| Queue slots | Read each channel's `postingSchedule` from Buffer, use `addToQueue` | One source of truth for times | Our own slot settings |
| Undo after queueing | Undo calls `deletePost` | Matches the optimistic + Undo rule | Confirm dialog |

## Code layout

```
src/
├── app/                     routes only: read params, render a feature
│   ├── p/[product]/growth/{,formats,drafts,taste,assets,queue,calendar,sent}
│   ├── p/[product]/         product overview
│   └── settings/
├── features/                screens, built from ui + shared (existing lint rules)
│   ├── products/  connections/  publishing/  assets/  memory/  remix/
├── server/                  server-only, new lint layer
│   ├── db/                  schema, migrations, repositories
│   ├── publisher/           interface + buffer adapter
│   ├── agent/               interface + claude adapter
│   ├── render/              templates → PNG
│   ├── media/               files on disk
│   └── secrets/             Keychain
├── components/{ui,shared}   unchanged
└── lib/                     ontology, pure helpers
```

New lint rules to add with it: `features` cannot import `server` internals (only its actions and types), and only `server/publisher` may talk to Buffer.

## Data model

| Table | Holds |
|---|---|
| `product` | name, folder path, urls, enabled areas |
| `channel` | Buffer channel id, service, assigned product, posting schedule cache |
| `asset` | product, kind, name, file path or quote text, source |
| `memory_item` | product, part (context, taste, voice), text, evidence |
| `format` | name, type, template id, slots, why it works, source |
| `remix_session` | product, format, rounds, variants shown, picks, steering text |
| `draft` | product, caption, media, channels, the remix it came from |
| `post` | draft snapshot, channel, Buffer post id, state, due time, error |
| `post_metric` | post, metric type, value, fetched at |

## The risky paths

1. **Posting twice.** Buffer documents no idempotency key. A post is saved locally as `sending` before the call. If the answer is lost (timeout, crash), Tentacle first lists the channel's posts in Buffer and looks for it. It only retries when the post is confirmed absent.
2. **Posting something I didn't approve.** Only one server function can call `createPost`, and only Add to queue, Schedule and Post now reach it. The agent has no tools and only returns text.
3. **A web page driving my localhost.** A server that can post as me must not accept requests from other sites: bind to `127.0.0.1`, check `Host` and `Origin` on every write.
4. **Rate limits.** As low as 150 requests per 15 min and 600 per day on Buffer Free. Reads come from the local cache; sync on open and on Refresh, no polling.
5. **Undo after it already went out.** Deleting in Buffer does not remove a published post from Threads. Undo disappears once the post is sent.

## Phases
Each phase ends with something I can use, `bun run check` green, and me trying it before the next one starts.

| # | Phase | Done when |
|---|---|---|
| 0 | **Prove the unknowns** (throwaway code) | With my real key: a text + image Threads post is scheduled far ahead, read back and deleted. We know which metrics Threads returns. SQLite driver runs on Node and Bun. `next/og` renders Vietnamese correctly. `claude -p` returns 3 variants fast enough to sit and wait for |
| 1 | **Products + Buffer** | I add Meowchi, paste my Buffer key, and assign its Threads channel to it |
| 2 | **Write and queue** | I write a post with an image, add it to the queue, see it in Queue, Calendar and later Sent, and can edit or undo it. **This alone replaces opening Buffer** |
| 3 | **Assets + Voice** | I drop in Meowchi's art, paste 10 of my own posts, and see proposed voice rules I can fix |
| 4 | **Remix** | I pick a format, pick 1 of 3 three times, and queue a post made from my assets, in my voice. Includes the format bank and Add posts I love (screenshots) |
| 5 | **What worked** | Growth and product overviews on real numbers, plus the "4× your usual" signal. Charts with no data source (MRR, signups, followers) are left out until one exists |

Order is deliberate: queueing comes before Remix because Remix needs somewhere to send its result, and phase 2 is useful on its own if Remix takes longer.

## Testing
- Unit tests for repositories, the send/reconcile state machine, and slot logic.
- Publisher and agent tested against fakes; no test ever calls Buffer or spends agent usage.
- Each phase checked in a real browser before it's called done.

## Open, and not blocking approval
- **Posts with a reply.** Not decided. Buffer supports it (`metadata.threads.thread`). If yes, it is a small addition to phase 2.
- **Where "what's working" shows.** Sent, Queue or Growth overview. Needed by phase 5.
- **Starter formats are mostly TikTok-shaped.** Before phase 4, choose the Threads-native set (text + image), probably starting from the Meowchi posts I like.

## Needed from me
- A Buffer personal API key for phase 0, created now so it has the media upload scope. I paste it into Keychain myself.

## Update 2026-12-23
Built in one go at the owner's request, instead of phase by phase.

- **Buffer Free limits.** 10 scheduled posts per channel, 150 requests per 15 minutes, 600 per day, and 1,000 per channel per 30 days (about 33 a day). Opening a screen checks Buffer at most every 15 minutes, with one request for waiting and sent posts together.
- **SQLite driver:** `@libsql/client`. It works in both Node (the app) and Bun (the tests).
- **Outcome unknown.** The draft is the claim: taking it off the drafts list lets only one request send it. If Buffer's answer is lost, the post stays `sending`. It is looked up in Buffer first, and only sent again when absent and at least a minute old.
- **Posts made in Buffer itself** also show in the queue, so their slot isn't offered as free. They are removed in Buffer.
- **Writing.** `claude -p` with no tools, no saved session and a fixed answer format. API keys are removed from its environment, so it can only use the subscription login. It runs only when a button is pressed.
- **Demo and tests** use a stand-in Buffer (`tests/fake-buffer.ts`, `TENTACLE_FAKE_BUFFER_URL`), limited to this Mac. It never reads the real key.
