# Socials: spec

Status: **READY_WITH_CONDITIONS**: built, and reads a real Buffer account. No real post has been sent from Tentacle yet

[Requirements](requirements.md) · [PRD index](../README.md) · [Vision](../../vision.md) · [Design](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp)

## Screens
| Screen | Design |
|---|---|
| Queue, List view | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Queue) |
| Optimistic action with undo | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Undo) |
| Queue, Calendar view | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Calendar) |
| Drafts | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Drafts) |
| A sent post, opened (dialog) | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Sent) |
| New post, threads, the time and the result after 3 days | [Threads formats canvas](https://claude.ai/artifact/CWYSeWt6fzbcSHunHawYn8) |

## Interface states (described, not designed)
loading, empty, typical, error with retry, stale (with last sync time), Buffer not connected (links to Settings).

## Technical direction
- Publishing goes through the Buffer GraphQL API, behind a `Publisher` interface so it can be swapped later.
- Buffer owns the timer for queued and scheduled posts. Tentacle reads status back.
- The API key lives in macOS Keychain and is only read server-side.
- Architecture, data model and phases: [build plan](../../plans/2026-12-17-v1-architecture.md).

From [Buffer's docs](https://developers.buffer.com), read 2026-12-17 (`attributed`, not tried with a real key):
- Media is uploaded to Buffer (`uploads.buffer.com`) and attached by id. No public hosting of our own is needed.
- Each channel's slots are readable as `postingSchedule`.
- Posts can be created, edited and deleted. No idempotency key is documented, so retries must check for the post first.
- Personal-key rate limits start at 150 requests per 15 min and 600 per day (Free plan).
- Post metrics are readable with a personal key and refresh daily. Threads reposts, replies and quotes are listed; Threads views are not explicitly listed; follower counts are not documented.
- Checked with the real account on 2026-12-23: Threads posts do return views, likes, replies, reposts, quotes and shares.

## Moved out of Growth (2026-12-23)
- Routes: the pages are in `socials/`. `growth/search` stays. Old addresses redirect in `next.config.ts`, keeping what follows the `?`.
- `/p/<product>/growth` redirects to `/p/<product>/socials`, because its overview lives there now.
- The stored module value stays `posts`, so nothing in the database changed. Only its name on screen is Socials.
- `/socials/sent` redirects to `/socials/calendar`. The calendar takes `?month=2026-12`, and `?sent=<group id>` opens a sent post.
- The switch hides the pages with the existing module gate.

## The `tentacle` command (2026-12-29)
- Code: `src/cli`, on the same server code as the screens. Lists are in the `batch` table. [Plan](../../plans/2026-12-29-command-line.md)
- No screen changed. The approval is Claude Code's own question.
- Tested with a stand-in Buffer. No real list has been sent yet.

## Open questions
- Which agent and model generate text while AI agents settings are Later?
- What puts a post in "awaiting approval" when there are no autopilots? Today I write and queue it myself, so this state may not be needed yet.

## Overview design
- [Socials overview](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-GrowthOverview)

Chart data: post metrics come from Buffer (see above). Followers, signups and revenue have no source in v1, so those charts wait.
