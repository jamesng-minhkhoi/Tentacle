# Growth → Content generation: requirements

Phase: **Now**, key feature of Growth. Direction approved 2026-12-17, including how the bank is filled: a starter set plus formats from accounts I admire

[Spec](spec.md) · [Growth](../requirements.md) · [Research](../../../research/fastlane.md)

## Problem
I can build products but I'm not good at marketing. I recognise a good post when I see one and can't produce one from a blank page. The posts that perform almost all have an image or video attached, so text generation alone doesn't solve it. (`attributed`: founder, 2026-12-17)

## Principle
**Visual first.** A post is its media plus a caption. Every surface (bank, review, queue, calendar, taste) shows the actual post, not a description of it.

## Primary channel
**Threads** (`attributed`: founder, 2026-12-17). Remix previews default to how the post looks on Threads: a short line of text with an image or a few images. Vertical slideshows and hook + demo video remain for TikTok and Reels.

## Requirements

### R0: A format bank I can browse by looking
When I want to post, I want to scroll a wall of formats that work, so I can point at one and say "that".

- [ ] Formats show as visual previews, filterable by type: slideshow, hook + demo, meme, before / after, wall of text
- [ ] The bank ships with the [20 starter formats](starter-formats.md)
- [ ] Each format is editable and deletable

### R1: Add posts I love
When I see a post I wish I'd made, I want to drop it in, so its format joins my bank.

- [ ] I can add screenshots, a screen recording or a link
- [ ] Tentacle proposes the formats it found, shown visually; only the ones I pick are added

### R2: Remix it for my product, 1 of 3 at a time
When I pick a format, I want to choose between three variants and narrow down in rounds, so I never create from scratch and every choice teaches Tentacle about me. The word is **Remix** everywhere (as in Fastlane), never "remake". Swiping and multi-select grids were both replaced by this (2026-12-17).

- [ ] Round 1, direction: three clearly different angles on the format
- [ ] Round 2, hook: three hooks inside the direction I picked
- [ ] Round 3, look: three visual treatments of the post I've narrowed to
- [ ] Each variant is a finished preview with a short name and why it's different
- [ ] In any round I can say what I'm going for in my own words and get three new ones; I can go back by clicking a completed step
- [ ] Clicking a variant picks it: rounds 1 and 2 advance immediately, round 3 selects it and shows one action, Add to queue. Nothing is queued without that; leaving keeps it as a draft
- [ ] Media comes from the product's Assets first (R6), then a photo library
- [ ] A post never reuses the media or sentences of the post it was learned from

### R3: Every pick improves the product's memory
When I choose one variant over two others, I want Tentacle to learn from it, so the next remix starts closer to right.

- [ ] While remixing, a panel shows what is being learned, split into **context** (what's true about the product) and **taste** (how it posts)
- [ ] Clicking a learned item lets me fix or remove it, before or after it is saved; learned items are saved when I finish the remix
- [ ] Facts are never invented: context comes from me or from a named source such as the landing page
- [ ] The words I type to steer a round count as signal too

### R4: Memory is per product and reusable
When I come back to make another post, I don't want to explain my product or my taste again.

- [ ] Each product has its own Taste page with its context, its taste, and examples I pick and pass on
- [ ] Every remix for that product, in any format, starts from that memory
- [ ] Each item shows where it came from (my words, a source, or how often I picked it) and is editable
- [ ] I can add items by hand, and copy a product's taste to another product as a starting point

### R5: Learn what works (Later)
- [ ] Formats show how their posts performed, and the best rise in the bank

### R6: Posts are made from my real assets (Now, approved 2026-12-17)
When I make a post, I want it built from my product's own icon, screenshots, art and photos, so it looks like my product and not like generated filler. Why: almost none of the best posts in the [reference account](https://www.threads.com/@meowchi.app) could have been made from a prompt.

- [ ] Assets is a sub page under Growth > Create, scoped to the current product
- [ ] I can add images and screen recordings by dropping them in or with Add files, and save a quote by pasting it
- [ ] Each asset shows a preview, a name, its kind (logo, character art, screenshot, photo, recording, or a saved quote such as a review) and how many posts use it; I can rename it, change its kind or remove it (with Undo)
- [ ] Remix looks for a fitting asset before using a photo library, and I can swap the asset on any variant or draft
- [ ] Removing an asset does not change posts already queued or sent
- [ ] With no assets yet, the page says what to add first and Remix still works
- [ ] Clicking an asset starts a Remix built around it
- [ ] There is no separate Moments page: a sale, a release or a saved review is an asset. Recent ones show first under "Just happened", marked New, with where they came from
- [ ] Until Revenue and Development are connected (both Later), "Just happened" holds only what I add myself; automatic ones come with those areas

### R7: Posts sound like me (Now, approved 2026-12-17)
When Tentacle writes for me, I want it in my language and my way of talking, so I don't rewrite every line.

- [ ] Voice is the third part of a product's Taste page, next to context and taste
- [ ] I set the language per product: Vietnamese, English, or both mixed
- [ ] I can paste posts I wrote myself as examples of how I sound
- [ ] Tentacle proposes voice rules (casing, pronouns, sentence length, recurring jokes), each showing its evidence: my posts or my edits. I can fix or remove any of them, with Undo
- [ ] When I rewrite a generated line, the change counts as evidence for Voice
- [ ] Every hook, caption and steer-and-regenerate for that product uses its Voice
- [ ] With no examples yet, drafts use the chosen language and no invented style rules

### R8: Show me what's working (direction decided 2026-12-17, placement open)
When a post does much better than usual, I want to notice it where I already look, so I can make another one like it.

- [ ] A post performing well above the product's usual is marked on an existing screen, with how much better (for example "4× your usual")
- [ ] It offers one action, Remix this, which opens the existing Remix starting from that post
- [ ] No new page, sidebar item or multi-post generator
- [ ] With too few posts or no metrics, nothing is shown

Placement is being picked from three options on the [proposal page](https://claude.ai/artifact/DGhwKVkTiZn4etMW3JjAYg): indicator on Sent, banner on Queue, or card on Growth overview. Buffer's docs say post metrics are readable with a personal key (`attributed`, read 2026-12-17); which ones Threads returns is checked in phase 0 of the build plan.

## Under consideration
- **A post with a reply.** Threads posts often put the link or the punchline in the first reply. Buffer supports it. Proposed 2026-12-17, not decided.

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
