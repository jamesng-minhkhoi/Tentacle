# Tentacle: vision

> One place to run every product I own, from growth to revenue. It starts with writing and scheduling each product's posts.

## Problem
Running several products solo means code in one tool, growth in another and revenue in a third. Nothing says what needs attention today, and repeat work is done by hand. (`attributed`: founder's own description, 2026-12-16)

## Who it's for
A solo builder running multiple products. v1 has exactly one user: me. **Threads is my main social channel**: I use it heavily, so Socials is designed for it first.

## What Tentacle is
- **A central space organised by product.** I pick a product first, and everything about it is inside: its socials, growth, development and revenue.
- **Content generation** inside Socials, the key feature: I'm not good at marketing, so I borrow visual formats that already work (slideshows, hook + demo videos, memes), remix them for a product by picking 1 of 3 variants at a time, and keep what I learn as hooks and rules for each channel. Knowledge groups product facts, limits and quotes by topic. Formats holds my tone, rules and hooks. I can keep a habit across channels or limit it to one. Posts are made from my product's real assets (icon, screenshots, art, photos) and written in my voice.
- **Places:** one list of where each product can be promoted, with what to post there and what I already did. I post myself (2026-12-28).
- **A content scheduler** inside Socials: queue the post and Buffer publishes it.
- **A `tentacle` command** so Claude can do the everyday work for me: look at numbers, save drafts and facts, and line up a week of posts. Nothing goes out until I say yes to that exact list (2026-12-29).
- **Formats** are shared across products. I can build and preview a format for Threads, Reddit, X, YouTube or LinkedIn. Each product keeps its own hooks and rules for all or some formats on one channel. Remix writes only for Threads, grouping ordered parts into posts and the hooks and rules that fit (2026-12-28).
- **In v1, seven Threads formats:** thread with a list, four apps I use, maker story, one question, honest confession, screenshot with one line, unpopular opinion. Tentacle never makes up a fact, a number or a story: it leaves a blank for me to fill. Slideshows and video come later (decided 2026-12-23).
- **Posts in any language.** Each product has its own languages, and every post has one. Formats work in every language; a tone line, rule or hook can be kept to some. One picture can have a version per language, times follow the reader's time zone, and results compare by language, format and hook (2026-12-29).
- **An overview per product** that shows what's going on with it.
- **Development and Revenue show real numbers** (decided 2026-12-23): Development reads GitHub through the `gh` login on this Mac, Revenue adds up RevenueCat (the app stores, one key per product) and Polar (my own checkout, one token for all). All of them only read.
- **Search, inside Growth:** how people find a product through Google, the app stores and AI answers. It shows the numbers, says what to fix next, and drafts each fix for me to approve (decided and built 2026-12-23). It also shows which parts of the store page are still in English for each language (2026-12-29).
- **Later: workflows** (autopilots, like n8n) that automate the repeat work, using the AI CLI agents I already pay for.
- **An inbox** that brings everything needing my decision to one place.

## Structure
```
Tentacle
├── Home                what needs me, across all products
├── Places              where to promote, one list for all products
├── Product A
│   ├── Overview        what's going on
│   ├── Socials         create and publish posts
│   ├── Growth          Search now; workflows later
│   ├── Development
│   ├── Revenue
│   └── Settings        a button on the overview: its icon, accounts and keys, and which modules are on
├── Product B
│   └── ...
└── Settings            only what every product shares
```
Each product turns its modules on or off: Socials, Website, Mobile app, Development and Revenue. Not every product is a website or an app. Off hides a module and stops reading its numbers; keys and data are kept (decided 2026-12-23).

## Principles
1. **Inbox first.** Opening Tentacle answers "what needs me?" before anything else.
2. **It asks before it acts.** Anything that leaves my machine (a post, reply, deploy, email) waits for approval unless I turned that off for that workflow. One yes can cover a list of posts, if I saw every word and time on it (2026-12-29).
3. **Plain language, power underneath.** "Every Friday at 9:00", not cron. Technical controls live under Advanced.
4. **Local first.** Runs on my Mac, at `127.0.0.1`, for me only. I can also open it from anywhere at a private `workers.dev` address: Cloudflare passes it through to the Mac, and I sign in with one password (decided 2026-12-27). The app, its data and its keys never move to the cloud, so that address works only while the Mac is on and online. Writing uses the Claude Code I'm already signed in to, on my own subscription, never a paid API key. Keys and numbers stay on it and never enter git. Numbers from other services are saved here and read again only when they can have changed ([rules](prd/performance.md)). Posts I schedule are handed to Buffer, so they go out even when the Mac is off.
5. **Models are swappable.** I can move a workflow to a cheaper model, and Tentacle shows me whether quality held before I do.

6. **Build only what I use.** A feature gets built when I have a real use for it today, not because it completes the picture.

## Vocabulary
| Technical | In the UI |
|---|---|
| Workflow / job | Autopilot |
| Cron schedule | "Every Friday at 9:00" |
| Runner + model | Saver / Balanced / Best |
| Prompt | "How should it write?" |
| Dry run | Try it (nothing is sent) |
| Approval gate | Asks you first |
| Daemon running | Assistant is on |

## Not Tentacle (for now)
- A SaaS for other people: no accounts, teams or billing
- A hosted or cloud service. Opening it remotely still uses the app on my Mac
- A replacement for GitHub, Stripe or analytics tools: it reads from and acts on them
- A wrapper around n8n: the engine is our own

## How I'll know it works
- I open Tentacle first in the morning, and not five other tabs.
- I schedule a week of posts for a real product from Tentacle, without opening Buffer.
- I can say what each product earned this week in under a minute.
