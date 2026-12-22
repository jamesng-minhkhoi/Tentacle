# Growth: spec

Status: **READY_WITH_CONDITIONS**: built, and reads a real Buffer account. No real post has been sent from Tentacle yet

[Requirements](requirements.md) · [PRD index](../README.md) · [Vision](../../vision.md) · [Design](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp)

## Screens
| Screen | Design |
|---|---|
| Queue | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Queue) |
| Optimistic action with undo | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Undo) |
| Calendar | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Calendar) |
| Drafts | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Drafts) |
| Sent | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Sent) |
| Search | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Search) |
| New post (dialog) | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Composer) |

## Interface states (described, not designed)
loading, empty, typical, error with retry, stale (with last sync time), Buffer not connected (links to Settings → Connections).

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

## Open questions
- Search: how does each source sign in, and which App Store Connect role is needed for install numbers? Check the official docs before building.
- Which agent and model generate text while AI agents settings are Later?
- What puts a post in "awaiting approval" when there are no autopilots? Today I write and queue it myself, so this state may not be needed yet.

## Overview design
- [Growth overview](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-GrowthOverview)

Chart data: post metrics come from Buffer (see above). Followers, signups and revenue have no source in v1, so those charts wait.
