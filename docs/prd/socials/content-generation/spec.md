# Socials → Content generation: spec

Status: **READY_WITH_CONDITIONS**: built and checked on sample data. Not tried with a real Buffer account yet

[Requirements](requirements.md) · [Starter formats](starter-formats.md) · [Research](../../../research/fastlane.md)

Formats by channel and Knowledge follow the [grouping design](https://claude.ai/artifact/WjGpqT594yKjZT6gsdAkLN#page-grouping), approved 2026-12-27. [Plan](../../../plans/2026-12-27-formats-by-channel.md).

The [Threads formats canvas](https://claude.ai/artifact/CWYSeWt6fzbcSHunHawYn8) is the design for Formats, Remix, Four apps and the result of a post. It replaces the older boards for those screens.

## Screens
| Screen | Design |
|---|---|
| The idea | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Generate) |
| Formats, Threads | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Formats) |
| Formats, Reddit | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-FormatsReddit) |
| Formats, a channel with nothing yet | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-FormatsEmpty) |
| Add a rule (dialog) | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-AddRule) |
| Add posts I love (dialog) | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Accounts) |
| Remix, round 1: direction | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Make) |
| Remix, round 2: hook | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Make2) |
| Remix, round 3: look | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Make3) |
| Edit a slideshow | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Edit) |
| Knowledge | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Knowledge) |
| Assets | [artboard](https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp#artboard-Assets) |

Photos in the mockups are placeholders, not the real photo source.

## Objects
- **Format**: channel, name, type, layout with slots, why it works, source
- **Product memory**, one per product: facts, things never to say, and voice (habits with their evidence, example posts I wrote). True on every channel
- **Hook** and **Rule**, many per product and channel: one line, with where it came from. Reddit also has **places**, the subreddits to post in
- **Asset**, many per product: file or saved text, name, kind (logo, character art, screenshot, photo, recording), where it came from. Releases and quotes use the same table and show in Knowledge. A queued post keeps its own copy of the media
- **Remix session**: format, rounds, the three variants shown in each, which was picked, any steering text, the story I told, and my answer to each blank
- **Thread**: a post with more than one part. The first part is the caption; the others are kept in `more`
- **Post candidate**: media + caption + channels; becomes a Draft or a queued Post

## Technical notes
Decisions are in the [build plan](../../../plans/2026-12-17-v1-architecture.md).

- Remix answers: exactly 3 posts, at most 500 bytes a part and no links. Refused: a sentence copied from the example, a number nobody gave, a personal story without blanks, the product named twice or before the end, a new blank in a first line, a quote card with words that are not in the post. A bad answer is retried once, then shown as an error with every pick kept.
- Quote cards: 1080 × 1350 PNG, Inter Tight bundled in the app, so drawing one never goes online. Emoji are left off the card.
- Rendering: templates exported to PNG locally. Hook + demo video is after v1.
- Media: uploaded to Buffer when the post is queued, so we host nothing.
- Channels: Threads first. Buffer's API schedules Threads posts, including a post with replies, as a `metadata.threads.thread` array with the post itself first (`attributed`: [Buffer docs](https://developers.buffer.com/examples/create-threaded-post.html), read 2026-12-17; not yet tried with a real account). If Buffer keeps fewer parts than were sent, the post is taken back out.
- Four apps: Apple's public search (`itunes.apple.com/search`), only while typing. The same words are asked once until the app restarts. Icons are saved on this Mac; other addresses than Apple's are refused.
- What works: from the founder's Threads research of 2026-12-23, kept in [format-evidence.ts](../../../../src/lib/format-evidence.ts). `attributed`, small samples.
- Still to confirm: what Buffer's API supports for TikTok photo posts and Instagram carousels before promising direct publishing.
- Voice: whether my past Threads posts can be imported automatically is unverified. Pasting them always works.
- Assets: files live in `~/Library/Application Support/Tentacle/`, outside the public repo.
- Photo source in v1: my uploads only. A licensed library or image generation is later.
- Reading a pasted TikTok / Reels / X link may not be possible without paid or unofficial access. Screenshots always work.
