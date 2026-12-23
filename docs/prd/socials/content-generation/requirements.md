# Socials → Content generation: requirements

Phase: **Now**, key feature of Socials. Direction approved 2026-12-17, including how the bank is filled: a starter set plus formats from accounts I admire

[Spec](spec.md) · [Socials](../requirements.md) · [Research](../../../research/fastlane.md)

## Problem
I can build products but I'm not good at marketing. I recognise a good post when I see one and can't produce one from a blank page. The posts that perform almost all have an image or video attached, so text generation alone doesn't solve it. (`attributed`: founder, 2026-12-17)

## Principle
**Visual first.** A post is its media plus a caption. Every surface (bank, review, queue, calendar, taste) shows the actual post, not a description of it.

## Primary channel
**Threads** (`attributed`: founder, 2026-12-17). Remix previews default to how the post looks on Threads: a short line of text with an image or a few images. Vertical slideshows and hook + demo video remain for TikTok and Reels.

## Requirements

### R0: A format bank I can browse by looking
When I want to post, I want to scroll a wall of formats that work, so I can point at one and say "that".

- [ ] Formats show as visual previews. v1 has five Threads types: question, confession, build in public, screenshot, opinion. They show under All; the ones I added show under Saved. Slideshows, Video and Memes keep their tab and say "Not in this version"
- [ ] The bank ships with one example of each type. The [20 visual starter formats](starter-formats.md) come later
- [ ] Each format can be removed, with Undo. A removed starter stays removed. Editing comes later

### R1: Add posts I love
When I see a post I wish I'd made, I want to drop it in, so its format joins my bank.

- [ ] I paste the words of one post, and can add its link and one picture. The link is kept as a note and never opened. Recordings come later
- [ ] Claude names the format and says in one line why it works, then it is added, with Undo. If Claude can't answer, I pick the type and it is saved anyway

### R2: Remix it for my product, 1 of 3 at a time
When I pick a format, I want to choose between three variants and narrow down in rounds, so I never create from scratch and every choice teaches Tentacle about me. The word is **Remix** everywhere (as in Fastlane), never "remake". Swiping and multi-select grids were both replaced by this (2026-12-17).

- [ ] Round 1, direction: three clearly different angles on the format
- [ ] Round 2, hook: three hooks inside the direction I picked
- [ ] Round 3, look: three treatments of the post I've narrowed to. v1 looks: words only, words with a picture from Assets, words with a quote card (light or dark)
- [ ] Each variant is a finished preview with a short name and why it's different
- [ ] In any round I can say what I'm going for in my own words and get three new ones; I can go back by clicking a completed step
- [ ] Clicking a variant picks it: rounds 1 and 2 advance immediately, round 3 selects it and shows one action, Add to queue. Nothing is queued without that; leaving keeps it as a draft
- [ ] Media comes from the product's Assets (R6). With no pictures there, Remix offers quote cards. A photo library comes later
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

- [ ] Assets is a sub page under Socials > Create, scoped to the current product
- [ ] I can add images and screen recordings by dropping them in or with Add files, and save a quote by pasting it
- [ ] Each asset shows a preview, a name, its kind (logo, character art, screenshot, photo, recording, or a saved quote such as a review) and how many posts use it; I can rename it, change its kind or remove it (with Undo)
- [ ] Remix looks for a fitting asset before using a photo library, and I can swap the asset on any variant or draft
- [ ] Removing an asset does not change posts already queued or sent
- [ ] With no assets yet, the page says what to add first and Remix still works
- [ ] Clicking an asset opens a new post with that asset in it (v1)
- [ ] There is no separate Moments page: a sale, a release or a saved review is an asset. Recent ones show first under "Just happened", marked New, with where they came from
- [ ] In v1, "Just happened" also reads the product's own folder when I open Assets: new features, fixes and releases from the last 14 days of git history, up to 8. It is read-only, local, and one I removed never comes back. Sales come with Revenue (Later)
- [ ] Logos and icons found in the folder are offered under Add files. They are copied only when I add them

### R7: Posts sound like me (Now, approved 2026-12-17)
When Tentacle writes for me, I want it in my language and my way of talking, so I don't rewrite every line.

- [ ] Voice is the third part of a product's Taste, opened from the `⋯` menu on the Taste page
- [ ] I set the language per product: Vietnamese, English, or both mixed. v1 is English only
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
