# Socials: requirements

Phase: **Now**
Scope: **per product.** Its own module, next to Growth; its data and settings belong to that product.

Moved out of Growth on 2026-12-23: making and publishing posts is its own job, with its own overview.

Content generation is the key feature here and has its own folder: [content-generation/](content-generation/requirements.md).

## Problem
Social posts for each product are scattered, written by hand and easy to drop for weeks. (`attributed`: founder, Dec 2026)

## Channels
**Threads is the primary channel** (`attributed`: founder, 2026-12-17). Composer, previews, queue and overview are designed for Threads first. TikTok, Instagram, X and LinkedIn stay available when connected in Buffer. Reddit is not in Buffer: Tentacle will write the post and I copy it over (2026-12-27).

Facebook Groups research: support explicit preview/apply import of evidence-backed format/rule candidates by language. No connected account, scheduler or publisher added. Recheck group permission before distribution (2027-01-02).

## Requirements

### R1: Write a post (Now)
When I want to post about a product, I want one composer for all its channels, so I write once and see how it will look.

- [ ] New post opens a dialog with this product's channels, and the post in the shape people will read it. Its count shows the channel with the least room left
- [ ] If the product has a Threads channel, it is listed first and selected by default
- [ ] A text-only post, or text with one image, is a complete Threads post: media is not required for Threads
- [ ] I can write it myself, generate it, or tell the AI what to change
- [ ] Save draft keeps the post in Drafts without sending anything to Buffer
- [ ] A post over a selected channel's character limit cannot be queued, and the channel is named
- [ ] A post can carry images or video, shown as it will appear
- [x] A post can have parts. I can add, split, move and remove them, and add my link with one click. It is never added for me (2026-12-23)
- [x] LinkedIn, Instagram and TikTok can't post a thread. I can join the parts into one post for them, or leave them out (2026-12-23)
- [x] A long first part gets one tip, which never stops the post (2026-12-23)
- [x] Every post has a language, starting in the product's current language; switching it swaps asset pictures and warns in amber (never blocking) if a version is missing (2026-12-29)
- [x] When a posting hours rule applies, the time picker shows the reader's clock when it differs from the owner's (2026-12-29)

### R2: Queue and schedule it (Now)
When a post is ready, I want to drop it into the next free slot or pick a time, so it goes out without me being there.

- [ ] The primary action is Add to queue (next free slot), Schedule (chosen time) or Post now
- [ ] Nothing is sent to Buffer until I press that action
- [x] The time shows as a sentence, "Goes out tomorrow at 18:30". Clicking it lists free times (2026-12-23)
- [x] A time another post already has can't be picked, and that post is never moved (2026-12-23)
- [x] A post that isn't ready says what is missing, and its button is grey (2026-12-23)
- [ ] A scheduled post can be edited or cancelled before it goes out
- [ ] A failed post shows the reason and can be retried without posting twice

### R3: See what's going out (Now)
When I open Socials, I want the week's posts and its gaps, so I know what to write next.

- [x] Socials is a folder in the sidebar tree, no tabs. Its name opens the overview; inside, in one flat list: Formats, Drafts, Knowledge, Assets, Queue (2026-12-23, Knowledge replaced Taste 2026-12-27)
- [x] A folder can be closed and stays closed after a restart. Closed, it shows the total of its counts and is highlighted when the current page is inside
- [ ] Each sub page has its own URL; Drafts and Queue show a count in the sidebar
- [ ] Queue shows posts by day, with empty slots that open the composer at that time
- [x] Queue has a List / Calendar switch; Calendar shows the same scheduled posts as a month (2026-12-23)
- [x] The calendar also shows sent posts, so there is no Sent page: views under each one, "—" when none are reported, and the total sent and viewed that month at the top (2026-12-23)
- [x] A sent post opens in the calendar with its views, likes, replies, words and a link to where it was published. A failed one says Failed in red and opens to its reason (2026-12-23)
- [x] A post opened or started from the calendar closes back to the same month (2026-12-23)
- [ ] Everything is scoped to the current product's channels
- [ ] If Buffer can't be reached, the last known posts are shown marked as stale

### R4: A module of its own (Now, built 2026-12-23)
When I work on posts, I want them in one place named after what they are, so I don't look for them inside Growth.

- [x] Socials sits first inside a product, above Growth, and holds everything about posts
- [x] The switch in the product's Settings is called Socials instead of Posts. A product that has it on or off keeps it that way
- [x] Pages are at `/p/<product>/socials/...`. Old `/growth/...` addresses for these pages still open the right page
- [x] Posts, drafts, assets, taste and connected accounts are unchanged by the move

### R5: Let Claude do it, with one yes (Now, built 2026-12-29)
When I don't want to open Tentacle, I want Claude to do the work and show me one list, so a week of posts takes one yes.

- [x] A `tentacle` command shows a product's status, results (including `--by language|format|hook`), drafts, queue, languages, knowledge, formats, places and free times (with `--language` and `--format`)
- [x] It can add, change and remove drafts (with `--language`, `--format`, `--hook`), languages and facts. Removing can be undone
- [x] A list shows the exact words, language, pictures (warning on a language mismatch without blocking), channel and time of every post before anything is sent
- [x] Claude Code asks me before a list is sent, in auto mode too
- [x] A list goes out once. If anything on it changed (words, pictures, channels, time, language, format or hook), or it is more than 7 days old, none of it goes out
- [x] A sent list can be taken back until each post goes out
- [x] The app and the command can't send the same post twice, even at the same moment
- [x] The command can't touch keys, passwords or deploys, remove a product, or post right now

## Non-goals
- Autopilots / workflows, for now
- Comments and DMs
- A separate analytics product: post numbers are limited to what Buffer reports
- Ad buying

## Success metrics
Targets are proposed (`unverified`) until confirmed.

| Metric | Target | Instrument | Owner |
|---|---|---|---|
| Weeks with at least one published item per active product | TBD after a baseline | local DB | Founder |

## Publishing in v1 (added 2026-12-23)
- Closing a post saves it in Drafts, with Undo. There is no Save draft button, except when the product has no channel yet
- Threads: 500 counted as UTF-8 bytes, 5 links counting repeats, JPG and PNG only, up to 8 MB. X 280, LinkedIn 3000, Instagram and TikTok 2200 characters
- Post now waits 10 seconds with Undo. If the window closes first, nothing is sent and the post stays in Drafts
- Queue shows free times for the next 7 days. A time with a post on any channel is taken
- Failed posts come first in Queue, with the reason and Retry. Posts made in Buffer itself are retried and removed there
- Buffer is checked when a screen opens, at most once an hour, and on Refresh. No polling

## Socials overview (added 2026-12-17)
Opens from the Socials row itself. Question it answers: **what should I post more of, and when?**
- [ ] Views, posts, views per post and followers gained, each with a trend
- [ ] Views per day, and views by channel
- [ ] Formats ranked by average views per post
- [ ] Best time to post: average views by day and hour
- [ ] Only metrics Buffer returns for the channel are shown. Buffer's docs do not list views for Threads or any follower count (read 2026-12-17), so those may be replaced by reactions and replies

## v1 (2026-12-23)
Socials overview:
- Followers gained has no source, so it says "Not connected". Views Buffer has not reported show as a dash, never zero
- A format or a time is only called good with at least 5 posts behind it
- The first views known for a post count on the day it went out; later ones on the day Buffer reported them
- Best times use each channel's own timezone
- Best posts sits below the charts

### CLI-first drafting

- Agents can inspect assigned channels and assets locally, preview imports and reuse attachments by product and ID.
- Invalid input leaves no new drafts or assets. Repeating an import preserves edits, removals and sent posts.
- Import saves drafts only. The owner still approves the exact prepared list before sending.
