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

## Search
Code: `src/server/search/` (reading and drafts), `src/features/search/` (screen). Tests use a stand-in, `tests/fake-search.ts`.

| Source | Signs in with | Reads |
|---|---|---|
| Google Search Console | The owner signs in with Google, view-only, through their own Desktop app client | Clicks per day, searches, pages with their searches |
| Google Play | The same sign-in, plus the Play Console bucket name | Monthly install files |
| App Store Connect | Team key: issuer ID, key ID, `.p8` text, and the vendor number | Daily sales reports, new reviews, keywords per language |
| App Store rating | No key, Apple's public lookup | US rating and number of ratings |
| Vercel | No key: its deploys are recorded on GitHub, read through `gh` | Last production deploy |
| Cloudflare | API token with Workers Scripts: Read, plus the account ID | Last deploy of the site's Worker |
| The website | No key | Whether it answers, `robots.txt`, `llms.txt`, up to 60 pages from the sitemap |

- Keys are kept per product in macOS Keychain. Nothing is ever written to these services.
- **Installs** count first downloads only, not updates or downloads again. With two stores connected, only days both have reported are added up.
- **Fix next**, most useful first: website down, AI crawlers blocked, untrue `llms.txt` lines, then titles people see but don't click, searches just after page one, and keywords that repeat the app's name.
- **"Pages that answer a question first"** is a rule, not an AI's opinion: the first paragraph under the title is a statement of useful length, not another question or a greeting. See `src/server/search/read-page.ts`.
- **llms.txt** is compared with the product's own files only when I press Compare, because it uses my Claude subscription. Each finding must quote a line that is really in the file.
- **A draft** changes one passage in one file of the site's folder, only after I approve it. If the file changed since, nothing is written. Undo puts the passage back. Tentacle doesn't commit or deploy the site.
- Store text is copied, never sent to a store.

## Open questions
- Search: which single App Store Connect role can read sales, reviews and app information? Not confirmed. Try it with the real account first.
- Decided 2026-12-23: Google uses the owner's sign-in, not a service account. Search Console refused the service account with "email not found", [a Google bug reported since April 2026](https://support.google.com/webmasters/thread/428766086/service-account-email-not-found-when-adding-to-search-console). Making the service account an owner would have given it more than viewing.
- Which agent and model generate text while AI agents settings are Later?
- What puts a post in "awaiting approval" when there are no autopilots? Today I write and queue it myself, so this state may not be needed yet.

## Overview design
- [Growth overview](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-GrowthOverview)

Chart data: post metrics come from Buffer (see above). Followers, signups and revenue have no source in v1, so those charts wait.
