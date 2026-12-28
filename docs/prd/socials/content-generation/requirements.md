# Socials → Content generation: requirements

Phase: **Now**, key feature of Socials. Direction approved 2026-12-17, with the bank filled by a starter set

[Spec](spec.md) · [Socials](../requirements.md) · [Research](../../../research/fastlane.md)

## Problem
I can build products but I'm not good at marketing. I recognise a good post when I see one and can't produce one from a blank page. The posts that perform almost all have an image or video attached, so text generation alone doesn't solve it. (`attributed`: founder, 2026-12-17)

## Principle
**Visual first.** A post is its media plus a caption. Every surface (bank, review, queue, calendar) shows the actual post, not a description of it.

## Primary channel
**Threads** (`attributed`: founder, 2026-12-17). Remix previews default to how the post looks on Threads: a short line of text with an image or a few images. Vertical slideshows and hook + demo video remain for TikTok and Reels.

## Requirements

### R0: Build and preview a format
I want to open one format, change how it reads and see an example as I work.

- [x] Switch between Formats and Writing rules, then choose Threads, Reddit, X, YouTube or LinkedIn. Reload and Back keep the channel, format and view.
- [x] The list, editor and example sit side by side and stack below 1100px. Formats are shared across products.
- [x] Create, rename and remove formats. Add, edit, drag, move by keyboard or menu and remove ordered parts. Add a part starts a post. A part can join the post above or start a new one. Blur or Enter saves. Undo brings a removed part or format back. Starter updates respect edits and removals.
- [x] Seven Threads starters, three Reddit starters and three each for X and YouTube. The latter two say “Not studied”. Show the available evidence and keep likes and replies distinct from installs.
- [x] An empty channel can copy from Threads. Writing is available for Threads only.
- [ ] The [20 visual starter formats](starter-formats.md) come later.

### R1: Add posts I love (removed 2026-12-28)
Not needed. Do not add it back without a new decision. Formats I saved earlier stay in the bank.

### R2: Remix it for my product, 1 of 3 at a time
When I pick a format, I want to choose between three variants and narrow down in rounds, so I never create from scratch and every choice teaches Tentacle about me. The word is **Remix** everywhere (as in Fastlane), never "remake". Swiping and multi-select grids were both replaced by this (2026-12-17).

- [x] Round 1, direction: a moment, a routine and a lesson, each a whole post I can read to the end
- [x] Round 2, first line: the post's own first line and two others. Then one short question for each blank
- [x] Round 3, a picture, optional: one from Assets, or a quote card (light or dark). Its words are copied from the post. "Use words only" skips it
- [ ] Each variant is a finished preview with a short name and why it's different
- [ ] In any round I can say what I'm going for in my own words and get three new ones; I can go back by clicking a completed step
- [ ] Clicking a variant picks it: rounds 1 and 2 advance immediately, round 3 selects it and "Open the post" shows it in the composer. Nothing is queued without Add to queue; leaving keeps it as a draft
- [ ] Media comes from the product's Assets (R6). With no pictures there, Remix offers quote cards. A photo library comes later
- [ ] A post never reuses the media or sentences of the post it was learned from
- [x] Nothing is made up. A detail only I know is a blank, like `[what you stopped checking]`, and a post with an open blank can't be queued. A number nobody gave is refused
- [x] At least two of the three directions don't name the product. One may name it once, at the end, without a link

### R2a: A story that really happened (built 2026-12-23)
When I want to write about my own work, I want to start from something true, so the post isn't made up.

- [x] Maker story asks first. It offers real numbers from Revenue, Queue and Development, people before money, and leaves out a zero
- [x] I can type my own number, or write without one. My words are all it uses
- [x] It says that only I can see the numbers

### R2b: Four apps I use (built 2026-12-23)
- [x] I pick three apps by searching the App Store. Tentacle never picks them for me
- [x] My product takes place 2, 3 or 4, never the first
- [x] The line is a suggestion I can edit. The picture is drawn on this Mac

### R3: Every pick improves the product's memory
When I choose one variant over two others, I want Tentacle to learn from it, so the next remix starts closer to right.

- [ ] While remixing, a panel shows what is being learned: a **fact** about the product, or a **rule** for the channel I'm writing for
- [ ] Clicking a learned item lets me fix or remove it, before or after it is saved; learned items are saved when I finish the remix
- [ ] Facts are never invented: context comes from me or from a named source such as the landing page
- [ ] The words I type to steer a round count as signal too

### R4: Memory is per product and reusable
When I come back to make another post, I don't want to explain my product or how I post again.

- [x] Knowledge groups facts, limits and saved quotes by topic for an app, business product or game. I can add my own topics, change kind and remove topics without losing lines.
- [x] Search covers every topic. The URL keeps the open topic. Narrow screens have Back. Answer opens and focuses a missing topic.
- [x] Enter adds a line. Pasting adds a batch with one Undo. I can edit, move, remove or start writing from a line.
- [x] I can ask for suggestions from the product README and docs. Only Add saves one.
- [x] I can see which lines the writer reads and how many fit. Every writing prompt forbids inventing a person, story, quote or number and claiming to be the only, first or best.
- [ ] Every remix for that product, in any format, starts from its Knowledge plus the hooks and rules for that format and channel, and of no other channel. Growth › Search reads Knowledge too
- [ ] Each item shows where it came from (my words, a source, or how often I picked it) and is editable
- [ ] I can add items by hand, and copy a product's hooks and rules for a channel to another product as a starting point

### R5: Learn what works
- [x] Three days after a post went out, opening it says in one sentence if it did better than my normal post, with both numbers and one next step (2026-12-23)
- [x] Normal is the middle of my last 12 posts. With fewer than 10 posts it says "Too early to tell." 10 is a starting guess (`unverified`)
- [ ] Formats show how their posts performed, and the best rise in the bank

### R6: Posts are made from my real assets (Now, approved 2026-12-17)
When I make a post, I want it built from my product's own icon, screenshots, art and photos, so it looks like my product and not like generated filler. Why: almost none of the best posts in the [reference account](https://www.threads.com/@meowchi.app) could have been made from a prompt.

- [ ] Assets is a sub page of Socials, scoped to the current product
- [ ] I can add images and screen recordings by dropping them in or with Add files, and nothing else: releases and saved quotes are in Knowledge (2026-12-27)
- [ ] Each asset shows a preview, a name, its kind (logo, character art, screenshot, photo or recording) and how many posts use it; I can rename it, change its kind or remove it (with Undo)
- [ ] Remix looks for a fitting asset before using a photo library, and I can swap the asset on any variant or draft
- [ ] Removing an asset does not change posts already queued or sent
- [ ] With no assets yet, the page says what to add first and Remix still works
- [ ] Clicking an asset opens a new post with that asset in it (v1)
- [x] What people said holds saved quotes. What it does offers releases with Add, Skip and Undo. A release becomes a fact only after Add.
- [x] Opening Knowledge checks up to eight recent changes from 14 days of local git history. Small fixes and releases already handled stay out of suggestions.
- [ ] Logos and icons found in the folder are offered under Add files. They are copied only when I add them

### R7: Posts sound like me (Now, approved 2026-12-17)
When Tentacle writes for me, I want it in my language and my way of talking, so I don't rewrite every line.

- [x] Formats › Writing rules shows Tone, Rules, Hooks in order. Sounds like, Words to avoid and Posts you wrote apply everywhere by default. I can limit each entry to this channel.
- [x] Each product has its own languages, any of them. Every post has one, picked before writing (2026-12-29)
- [x] A tone line, rule or hook works in every language unless I limit it. If two disagree, the limited one wins, except the locked "Always" rules
- [ ] I can paste posts I wrote myself as examples of how I sound
- [ ] After 5 examples, Learn my voice proposes up to 6 voice rules (casing, pronouns, sentence length, recurring jokes), each showing its evidence: my posts or my edits. I can fix or remove any of them, with Undo
- [ ] When I rewrite a generated line, the change counts as evidence for Voice
- [ ] Every hook, caption and steer-and-regenerate for that product uses its Voice
- [ ] With no examples yet, drafts use the chosen language and no invented style rules

### R8: Show me what's working (direction decided 2026-12-17, placement open)
When a post does much better than usual, I want to notice it where I already look, so I can make another one like it.

- [ ] A post performing well above the product's usual is marked on an existing screen, with how much better (for example "4× your usual")
- [ ] It offers one action, Remix this, which opens the existing Remix starting from that post
- [ ] No new page, sidebar item or multi-post generator
- [ ] With too few posts or no metrics, nothing is shown

Placement is being picked from three options on the [proposal page](https://claude.ai/artifact/DGhwKVkTiZn4etMW3JjAYg): indicator on Sent, banner on Queue, or card on the Socials overview. Buffer's docs say post metrics are readable with a personal key (`attributed`, read 2026-12-17); which ones Threads returns is checked in phase 0 of the build plan.

### R9: Hooks and rules by channel and format
I want to reuse a first line or rule wherever it fits this product.

- [x] Add a hook or rule on the current channel for only this format, some formats or any format. The composer shows applicable hooks at the first line or title and rules below the parts.
- [x] Writing rules keeps inline editing, scope, evidence and removal for hooks and rules. Undo covers removals and scope changes. The platform limit and two built-in rules are locked.
- [x] YouTube starts with a general hook and video rule, plus a rule specific to Show one thing. Only live formats count. A scoped item with none left says “No format” and stays out of writing.
- [x] Copy between products on the same channel with scope intact. Copy from Threads maps by format and skips items with no match.
- [x] Reddit also lists subreddits, good scores and removal rates under Where to post.

### R10: Write for Reddit, X, YouTube and LinkedIn (next, after R9)
- [ ] Remix writes for the format's channel, with that channel's limits
- [ ] Reddit gives a title and a post to copy. Tentacle can't post there, and says so
- [x] Until then, formats outside Threads can be edited and previewed, and the page says why

## Under consideration
- None. A post with a reply is now a thread (built 2026-12-23).

## Order of difficulty
1. Image posts: slideshows, memes, before / after, wall of text
2. Hook + demo video from my own screen recordings
3. AI UGC (a generated person talking). Later

## Non-goals
- Scraping feeds or auto-discovering trends, for now
- Posting without my approval
- Paid ads
- Bought or warmed accounts

## Success metric
Posts per week queued from a format with light or no editing. Target to be set after two weeks of real use.
