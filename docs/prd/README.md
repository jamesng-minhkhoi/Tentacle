# Tentacle: PRD

Start with the [vision](../vision.md). UI work follows the [design system](../design-system/README.md). Each feature owns a folder:

```
docs/prd/<feature>/
├── requirements.md   what and why: problem, user stories, acceptance criteria, non-goals, metrics
└── spec.md           how: status, interface states, technical spec, open questions
```

## What gets built
Nothing gets built until I have a real use for it today.

- **Now:** register a product and see its overview, connect Buffer, Socials (remix posts from formats using the product's assets and my voice, queue them, see what's going out) Growth (Search) and Places (where to promote each product). No autopilots/workflows yet.
- **Later:** everything else. These folders are notes, not a backlog, and have no order or date.
- **Moving something to Now:** I can name the last time I needed it and what I did instead. Even then, build only the requirements that case needs.

## How it's organised
By product, not by domain.

- **App level:** Home, Places, Products, Settings.
- **Inside each product:** Socials, Growth, Development, Revenue and its own Settings. Each product turns on only the modules it uses (Socials, Website, Mobile app, Development, Revenue), and each module's data belongs to that product.
- **Inside Socials:** Formats, Drafts, Knowledge, Assets, and Queue, in one flat list. Formats has a channel switch and holds that channel's hooks and rules. Queue has two views, List and Calendar. Sent posts are in the calendar.
- **Inside Growth:** Search. Later, Workflows, with Approvals and Quality checks as parts of it. Not a separate module for now. Pending approvals from all products also surface on Home.

## Key feature
- [Content generation](socials/content-generation/requirements.md): visual-first: format bank (20 starters), remix, hooks and rules per channel, knowledge, assets, voice. Based on [Fastlane research](../research/fastlane.md) (approved 2026-12-17)

## How we work
1. Discuss and design first. The design canvas and these docs are updated in the same pass as any decision.
2. Build only when asked. Work goes straight to `main`.
3. A screen that doesn't match the canvas isn't done.

## Features
| Feature | When | Status | |
|---|---|---|---|
| [Products](products/requirements.md) | Now | READY_WITH_CONDITIONS: built, in use for Petio | [spec](products/spec.md) |
| [Places](places/requirements.md) | Now | READY_WITH_CONDITIONS: built and filled from my list; I post by hand. | [spec](places/spec.md) |
| [Home](home/requirements.md) | Later | READY_WITH_CONDITIONS: layout locked (A1 Inbox-first), depends on approvals + workflows | [spec](home/spec.md) |
| [Workflows (Autopilots)](growth/workflows/requirements.md) | Later | NOT_READY: builder design (B2 step list is recommended) and run log are unconfirmed | [spec](growth/workflows/spec.md) |
| [Approvals](growth/workflows/approvals/requirements.md) | Later | READY_WITH_CONDITIONS: screens need design | [spec](growth/workflows/approvals/spec.md) |
| [Quality checks (Evals)](growth/workflows/evals/requirements.md) | Later | READY_WITH_CONDITIONS: layout locked (E1), needs workflows first; cost measure is open | [spec](growth/workflows/evals/spec.md) |
| [Socials](socials/requirements.md) | Now | READY_WITH_CONDITIONS: built, reads the real Buffer account; no real post sent from Tentacle yet. | [spec](socials/spec.md) |
| [Growth](growth/requirements.md) | Now | READY_WITH_CONDITIONS: Search is built, Google and Cloudflare are connected for one product, App Store is not | [spec](growth/spec.md) |
| [Development](development/requirements.md) | Now | READY_WITH_CONDITIONS: overview built; agent tasks and last deploy are Later | [spec](development/spec.md) |
| [Revenue](revenue/requirements.md) | Now (RevenueCat, Polar); costs Later | READY_WITH_CONDITIONS: RevenueCat is connected to a real project; Polar is built but has no real token yet | [spec](revenue/spec.md) |
| [Settings](settings/requirements.md) | Now | READY_WITH_CONDITIONS: built, real Buffer account connected | [spec](settings/spec.md) |

## Performance
Rules for every feature that reads another service: [performance requirements](performance.md).

## Decided
- Claude works in Tentacle through a `tentacle` command. I approve one exact list of posts in the chat, and it goes out once, within 7 days. No new screen (2026-12-29). [How it works](../plans/2026-12-29-command-line.md)
- Places is one list for every product, a column each, not a list per product. I post myself; the list stays in the local database, never in git (2026-12-28)
- Making and publishing posts is its own module, Socials, next to Growth. Growth keeps Search (2026-12-23)
- Settings are split: each product has its own, with a switch per module, and the shared Settings holds only Buffer, Polar, the Google client and Writing (2026-12-23)
- Revenue is one total from every store, not one column per store. Polar is read-only (2026-12-23)
- Outside numbers are saved locally and refreshed on an interval per source, never on every visit (2026-12-23)
- Local first: launchd daemon + localhost web UI (2026-12-08)
- Remote access through a free Cloudflare Worker and a private tunnel to the Mac, with one owner password. No own domain, no paid plan, no hosting in the cloud (2026-12-27). [How it works](../remote.md)
- Own workflow engine, not n8n (2026-12-08)
- Workers are CLI agents on existing subscriptions (2026-12-08)
- Home layout: Inbox-first (2026-12-08)
- Navigation is grouped by product, then by area (2026-12-16; replaces the domain-first nav from 2026-12-08)
- Quality checks layout: comparison table + promotion gate (2026-12-08)
- Publishing goes through the Buffer API, behind a swappable publisher interface; posts carry images or video. UI adapts Buffer: queue with slots, calendar, one composer (2026-12-17)
- Every overview page leads with charts: Home, product, Socials, Development, Revenue (2026-12-17)
- Remix is pick 1 of 3, in rounds (direction, hook, look). Picks build each product's facts and its rules for the channel. No swiping, no big grids (2026-12-17)
- Few actions per screen: clickable cards, one primary action, the rest appears on demand. Rules in [guidelines](../design-system/guidelines.md#few-actions-per-screen) (2026-12-17)
- Optimistic UI with Undo on every change; no "Are you sure?" where undo is possible. Rules in [guidelines](../design-system/guidelines.md#optimistic-with-undo) (2026-12-17)
- The sidebar is a folder tree: lines and folder icons show what belongs where, everything is open until I close a folder, and Socials itself opens its overview, so there is no separate Overview row (2026-12-23)
- Navigation: an area's views are sub pages in the sidebar, never tabs. Two views can share a row and a top switch in two cases. Queue has List and Calendar. Formats has Formats and Writing rules. Each view keeps its own address. Socials = Formats, Drafts, Knowledge, Assets, Queue, in one flat list with no folders inside. Growth = Search (2026-12-17, changed 2026-12-23)
- No Sent page. The calendar is a month: sent posts show their views, and open to their numbers, words and link (2026-12-23)
- Each product has Assets (the real media posts are made from) and a Voice (how it writes, in Formats › Writing rules since 2026-12-28) (2026-12-17)
- What is true about a product is separate from how to write for a channel. Knowledge groups facts by topic. Formats has a channel switch and holds tone, rules and hooks. Taste is gone (2026-12-27)
- What's working is a signal inside an existing screen with one action (Remix this). "Do more of this" as its own feature or screen was rejected. Placement not picked yet (2026-12-17)
- No Moments page. Things worth posting about (a sale, a release, a review) show in Knowledge and start a post from there (2026-12-17, moved from Assets 2026-12-27)

Current plans: [Knowledge by topic](../plans/2026-12-28-knowledge-topics.md) (approved 2026-12-28), [format composer](../plans/2026-12-28-format-composer.md) (approved 2026-12-28), [formats by channel, and Knowledge](../plans/2026-12-27-formats-by-channel.md) (approved 2026-12-27) and [v1 architecture and implementation](../plans/2026-12-17-v1-architecture.md) (draft, awaiting approval)

Design canvas: https://claude.ai/artifact/N7WQ6vfzyfnf3DG7V4FQNp
