# Socials → Content generation: spec

Status: **READY_WITH_CONDITIONS**: built and checked on sample data. Not tried with a real Buffer account yet

[Requirements](requirements.md) · [Starter formats](starter-formats.md) · [Research](../../../research/fastlane.md)

Formats by channel and Knowledge follow the [grouping design](https://claude.ai/artifact/WjGpqT594yKjZT6gsdAkLN#page-grouping), approved 2026-12-27. [Plan](../../../plans/2026-12-27-formats-by-channel.md).

Use the existing queue composer for new posts. See [design deviations](../../../design/deviations.md).

## Screens
| Screen | Design |
|---|---|
| The idea | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Generate) |
| Formats and Writing rules | Main, Scope, YouTube and Library HTML boards in the [approved composer plan](../../../plans/2026-12-28-format-composer.md) |
| Edit a slideshow | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Edit) |
| Knowledge | [KB1–KB5 and KnowTone](https://claude.ai/artifact/8fWCU8EsbuZtuviCtMfwDb) |
| Assets | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Assets) |

Photos in the mockups are placeholders, not the real photo source.

## R0 and R9 · Format composer

The Formats URL carries `channel`, `format` and `view` (formats or library). Unknown selections fall back to the first live format for the channel. At 1100px and above the list, editor and preview share one row. Narrower windows stack them in that order.

The shared format has a 1–60 character name and one to eight parts. A null `format.parts` derives defaults. Otherwise the JSON array stores stable IDs, position, label (1–60), hint (up to 160) and example (up to 500). Adjacent parts can share a post number. Numbers start at 1 with no gaps. Preview and counts use whole posts. A single newline separates parts within an example post, a blank line separates posts. Reddit uses Title and Post. YouTube uses Video, Title and Description. Blur and Enter save and set `edited` to protect local changes. The composer opens one empty part per post group.

Only hooks and rules use `memory_item.scope`. Null applies across the channel. Selected scopes contain 1–50 distinct live format IDs on that channel. Filter before applying the writing prompt budget. Removed formats stop counting without widening the scope. Undo can restore a previous selection. Copy from Threads translates IDs to existing names or new copies, skipping unmapped selections. Copy across products retains IDs. Starter evidence upgrades only untouched rows. Fixed platform rules are read-only. The CLI can save drafts for assigned channels.

## R4, R6 and R7 · Knowledge and Writing rules

The [topic plan](../../../plans/2026-12-28-knowledge-topics.md) supersedes the earlier Knowledge and Library boards. Knowledge uses `?topic=` for selection. The base address shows the list on narrow screens and About on desktop. Each product stores a kind (default app) and custom topics. Untagged facts and lines with unavailable topics resolve to About. Hiding a custom topic retains its ID so Undo restores membership. Existing never lines resolve to Don’t claim. Quotes retain asset IDs. A paste saves up to 200 lines atomically. Write a post opens the Queue composer by line or asset ID.

Release decisions are separate from assets. Add and Undo change the decision and fact together. Folder suggestions require a click. The server collects the root README and visible Markdown under docs, skipping symlinks, up to 16,000 bytes per file, 64,000 total and 50 files. The subscription CLI receives text without tools. Suggestions stay local to the open topic until Add.

Writing rules keeps `view=library`. Tone uses the existing voice and voice-example records. Null channel applies everywhere. A Never use list stays together with one channel choice. Learning uses at least five applicable posts. If any input is scoped, the resulting habits stay on that channel.

Growth writing prompts always include both locked rules outside saved data. After filtering for channel and format, select newest whole lines that fit each budget and group facts by topic. Facts and example posts each get 12,000 characters. Limits, tone habits, hooks and rules each get 6,000. Knowledge previews its portion and reports how many lines fit. Writing rules reports overflow for the current selection.

## Objects
- **Format**: channel, name, type, ordered parts, why it works, source
- **Product memory**, one per product: facts and limits grouped by topic, plus tone habits and example posts with optional channel scope
- **Hook** and **Rule**, many per product and channel: one line, scope and evidence. Reddit also has **places**, the subreddits to post in
- **Asset**, many per product: file or saved text, name, kind (logo, character art, screenshot, photo, recording), where it came from. Releases and quotes use the same table and show in Knowledge. A queued post keeps its own copy of the media
- **Historical sessions** remain in `remix_session`. Editing a draft preserves `draft.remix_id`. No migration or cleanup runs.
- **Thread**: a post with more than one part. The first part is the caption; the others are kept in `more`
- **Post candidate**: media + caption + channels; becomes a Draft or a queued Post

## Technical notes
Decisions are in the [build plan](../../../plans/2026-12-17-v1-architecture.md).

- Media: uploaded to Buffer when the post is queued, so we host nothing.
- Channels: Threads first. Buffer's API schedules Threads posts, including a post with replies, as a `metadata.threads.thread` array with the post itself first (`attributed`: [Buffer docs](https://developers.buffer.com/examples/create-threaded-post.html), read 2026-12-17; not yet tried with a real account). If Buffer keeps fewer parts than were sent, the post is taken back out.
- What works: from the founder's Threads research of 2026-12-23, kept in [format-evidence.ts](../../../../src/lib/format-evidence.ts). `attributed`, small samples.
- Still to confirm: what Buffer's API supports for TikTok photo posts and Instagram carousels before promising direct publishing.
- Voice: whether my past Threads posts can be imported automatically is unverified. Pasting them always works.
- Assets: files live in `~/Library/Application Support/Tentacle/`, outside the public repo.
- Photo source in v1: my uploads only. A licensed library or image generation is later.
