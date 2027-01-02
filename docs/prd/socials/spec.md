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
- Languages support ([plan](../../plans/2026-12-29-languages.md)): `languages <product> [--add] [--remove] [--use]`, `--by language|format|hook` on `results`, `--language` on `formats`, `times`, `draft add` and `draft edit`, `--format` and `--hook` on `draft add` and `draft edit`, language shown in `drafts`, `queue` and `batch show`, picture-language mismatch warnings on lists, and language/format/hook included in the list fingerprint.
- Tested with a stand-in Buffer. No real list has been sent yet.

## Facebook Groups research (2027-01-02)
- Content-only channel with global language-specific formats and per-product rules, reusing existing schema. `research import` validates clean source permalinks and observation metadata, previews by default, and applies atomically with immutable IDs.
- `formats --channel facebook --language vi --json` returns matching source evidence and rules; no starter formats, scheduler or publisher integration. Attribution is not verification. [Import contract](../../facebook-research.md).

## Languages on screens (2026-12-29)
- **Formats**: searchable language pill beside the channels (`LanguagePicker`), product's languages first, `"Find or add a language"`. Choosing one is remembered for the product and filters formats, rules and preview example words. Limited formats show `"Only Vietnamese"`. Missing non-English examples say `"Preview, in English for now"` with `"Write one in <language>"`. The `⋯` menu holds `"Use this format in: Every language / Only these"` with chips and `"+ Language"`, above `"Remove format"`.
- **Writing rules**: filter pill defaults to `"Every language"`; rules, hooks and tone rows show a language column (`Vietnamese` or amber `"4 languages"`) that opens the `"Use it in"` popover. The New rule dialog adds `"Use it in"` and optional posting hours (`from`, `to`, whose time). Posting time rules show an editable chip such as `"6 to 9 pm, reader’s time"`.
- **Assets**: one card per picture with version summary (`"3 of 6 languages"`, `"English only"`, `"No words, fits every language"`). Clicking opens the side panel with a slot per language, multi-file `"Add screenshots"` drop/upload (Claude reads the language and warns when unsure), language correction, remove version, `"Make a post from it"`, and Undo on every change.
- **Composer**: new drafts start in the product's active language. Language pill swaps asset pictures to the matching version (hand-added files stay untouched) and shows `"<Language> version picked for you"` or an amber non-blocking notice with `"Add <Language> version"` and `"Use one without words"`. Time picker shows the reader's clock when it differs (`"6:30 for you, 18:30 in New York"`). Drafts and Queue rows name the language when set.
- **Product settings**: App Store provider number (`pt=`) row under Mobile, saying where to find it in App Store Connect.

## Open questions
- Which agent and model generate text while AI agents settings are Later?
- What puts a post in "awaiting approval" when there are no autopilots? Today I write and queue it myself, so this state may not be needed yet.

## Overview design
- [Socials overview](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-GrowthOverview)

Chart data: post metrics come from Buffer (see above). Followers, signups and revenue have no source in v1, so those charts wait.

## Local imports

The [CLI guide](../../../skills/tentacle/SKILL.md) shows commands and a version 1 manifest. JSON replies use `ok` and `data` or `error`, with optional `code` and `issues`. Exit codes are 0 and 1.

Asset inputs are direct regular files or one folder level. Skip hidden entries, links and unsupported files in folders. Refuse direct invalid paths. Check signatures and decode PNG, JPEG and WebP up to 20 MiB and 64 million pixels. Check MP4 and MOV containers up to 60 MiB. Match SHA-256 per product under a lock, including hidden rows. Unknown language stays null. Explicit Undo restores a file. Draft attachments take an optional one-based part number and at least four ID characters.

Use distinct keys, assigned channels and 1–20 parts per post. Each part has text and optionally up to 20 asset IDs with alt text. Missing alt uses the asset name with a warning. Reject extra fields and duplicates. Validate the whole file before inserting any drafts. Compare tagged content by product and key. Return created, unchanged, conflict, removed or already-sent. Review unknown services manually. Dry runs skip writes and sending remains separate.

Old `/p/:product/socials/remix` links redirect to Formats. The format action opens `queue?compose=new&format=<id>`. Stored sessions, media, knowledge, format examples and draft links remain intact.
