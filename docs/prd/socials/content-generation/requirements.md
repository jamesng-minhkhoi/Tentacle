# Socials → Content generation: requirements

Phase: **Now**, key feature of Socials. Direction approved 2026-12-17, including how the bank is filled: a starter set plus formats from accounts I admire

[Spec](spec.md) · [Socials](../requirements.md) · [Research](../../../research/fastlane.md)

## Problem
I can build products but I'm not good at marketing. I recognise a good post when I see one and can't produce one from a blank page. The posts that perform almost all have an image or video attached, so text generation alone doesn't solve it. (`attributed`: founder, 2026-12-17)

## Principle
**Visual first.** A post is its media plus a caption. Every surface (bank, review, queue, calendar) shows the actual post, not a description of it.

## Primary channel
**Threads** (`attributed`: founder, 2026-12-17). Remix previews default to how the post looks on Threads: a short line of text with an image or a few images. Vertical slideshows and hook + demo video remain for TikTok and Reels.

## Requirements

### R0: A format bank I can browse by looking
When I want to post, I want to scroll a wall of formats that work, so I can point at one and say "that".

- [ ] Formats show as visual previews. There are seven Threads formats: thread with a list, four apps I use, maker story, one question, honest confession, screenshot with one line, unpopular opinion. Reddit has three: real question, show it in a video, show a result. The ones I added show with the channel I added them to
- [ ] A switch at the top picks the channel: Threads, Reddit, LinkedIn or X. Each has its own formats, hooks and rules, all on this one page (2026-12-27)
- [ ] A channel with nothing yet offers one button that copies the formats, hooks and rules from Threads (2026-12-27)
- [x] Each card says what the format is and how sure we are that it works, in plain words. The numbers behind that open on a click, and say they count likes and replies, not installs (2026-12-23)
- [x] Words in a card are labelled Example, because nobody posted them (2026-12-23)
- [ ] The bank ships with one example of each type. The [20 visual starter formats](starter-formats.md) come later
- [ ] Each format can be removed, with Undo. A removed starter stays removed. Editing comes later

### R1: Add posts I love
When I see a post I wish I'd made, I want to drop it in, so its format joins my bank.

- [ ] I paste the words of one post, and can add its link and one picture. The link is kept as a note and never opened. Recordings come later
- [ ] Claude names the format and says in one line why it works, then it is added, with Undo. If Claude can't answer, I pick the type and it is saved anyway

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

- [ ] Each product has a Knowledge page inside Socials: what's true, what never to say, how it sounds, what's new, and what people said. It has no channel switch, because it applies everywhere (2026-12-27)
- [ ] Every remix for that product, in any format, starts from its Knowledge plus the hooks and rules of the channel it is for, and of no other channel. Growth › Search reads Knowledge too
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
- [ ] There is no separate Moments page: a release or a saved review is in Knowledge, under "What's new" and "What people said". Clicking one starts a post from it. Small fixes are left out and counted (2026-12-27)
- [ ] "What's new" reads the product's own folder when I open Knowledge: new features, fixes and releases from the last 14 days of git history, up to 8. It is read-only, local, and one I removed never comes back. Sales come with Revenue (Later)
- [ ] Logos and icons found in the folder are offered under Add files. They are copied only when I add them

### R7: Posts sound like me (Now, approved 2026-12-17)
When Tentacle writes for me, I want it in my language and my way of talking, so I don't rewrite every line.

- [ ] Voice is a card on the Knowledge page, "How it sounds" (2026-12-27)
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

### R9: Hooks and rules per channel (built 2026-12-27)
When I write for a channel, I want its own first lines and rules, because what works on Threads gets removed on Reddit.

- [x] Hooks and Rules are two cards on the Formats page, for the channel I'm on. There is no page for either
- [x] Each product has its own. I can add, fix and remove them, with Undo
- [x] A new rule or hook can go on several channels at once. The channel I came from is already ticked
- [x] Threads and Reddit start with a few, each saying where it comes from. One I removed stays removed
- [x] Reddit also has "Where to post": subreddits with a good score and how many posts get removed. A subreddit nobody studied says so

### R10: Write for Reddit, LinkedIn and X (next, after R9)
- [ ] Remix writes for the format's channel, with that channel's limits
- [ ] Reddit gives a title and a post to copy. Tentacle can't post there, and says so
- [x] Until then, formats outside Threads can be read but not opened, and the page says why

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
