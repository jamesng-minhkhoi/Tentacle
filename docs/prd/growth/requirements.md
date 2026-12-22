# Growth: requirements

Phase: **Now** (Create, Publish and Search; Workflows are Later)
Scope: **per product.** Lives inside a product; its data and settings belong to that product.

Content generation is the key feature here and has its own folder: [content-generation/](content-generation/requirements.md).

## Problem
Social posts and content for each product are scattered, written by hand and easy to drop for weeks. (`attributed`: founder, Dec 2026)

## Channels
**Threads is the primary channel** (`attributed`: founder, 2026-12-17). Composer, previews, queue and overview are designed for Threads first. TikTok, Instagram, X and LinkedIn stay available when connected in Buffer.

## Requirements

### R1: Write a post (Now)
When I want to post about a product, I want one composer for all its channels, so I write once and see how it will look.

- [ ] New post opens a dialog with this product's channels, the text, a preview per channel and a character count per channel
- [ ] If the product has a Threads channel, it is listed first, selected by default, and its preview is the one shown first
- [ ] A text-only post, or text with one image, is a complete Threads post: media is not required for Threads
- [ ] I can write it myself, generate it, or tell the AI what to change
- [ ] Save draft keeps the post in Drafts without sending anything to Buffer
- [ ] A post over a selected channel's character limit cannot be queued, and the channel is named
- [ ] A post can carry images or video, shown as it will appear

### R2: Queue and schedule it (Now)
When a post is ready, I want to drop it into the next free slot or pick a time, so it goes out without me being there.

- [ ] The primary action is Add to queue (next free slot), Schedule (chosen time) or Post now
- [ ] Nothing is sent to Buffer until I press that action
- [ ] A scheduled post can be edited or cancelled before it goes out
- [ ] A failed post shows the reason and can be retried without posting twice

### R3: See what's going out (Now)
When I open Growth, I want the week's posts and its gaps, so I know what to write next.

- [x] Growth is a folder in the sidebar tree, no tabs. Its name opens the overview; inside are Create (Formats, Drafts, Taste, Assets) and Publish (Queue, Calendar, Sent)
- [x] A folder can be closed and stays closed after a restart. Closed, it shows the total of its counts and is highlighted when the current page is inside
- [ ] Each sub page has its own URL; Drafts and Queue show a count in the sidebar
- [ ] Queue shows posts by day, with empty slots that open the composer at that time
- [ ] Calendar shows the same scheduled posts as a week
- [ ] Everything is scoped to the current product's channels
- [ ] If Buffer can't be reached, the last known posts are shown marked as stale

### R4: Search (Now: built 2026-12-23, not yet tried with real accounts)
When I want more people to find a product, I want its Google, app store and AI-answer numbers in one place with a short list of what to fix, so I don't export files and compare them by hand.

- [x] Shows clicks from Google, store installs, store rating and whether the website is up
- [x] "Fix next" lists the few changes with the most to gain, each with its reason and source
- [x] Every fix opens as a draft with before and after. Website changes are prepared in the site's folder on this Mac; store text is ready to copy. Nothing goes live without my approval
- [x] Checks whether AI crawlers can read the site, whether pages answer a question first, and whether `llms.txt` claims something the product doesn't do
- [x] A source that isn't connected says so, and never shows zero
- [ ] Google Play rating and reviews (Later). The store rating is the App Store one, from the US

Sources, all read-only: Google Search Console, App Store Connect, Google Play Console, Cloudflare and Vercel. How often each is read: [performance requirements](../performance.md). AI answers have no official numbers, so Tentacle checks the site and doesn't estimate mentions.

## Non-goals
- Autopilots / workflows, for now
- Comments and DMs
- A separate analytics product: post numbers are limited to what Buffer reports, and Search to its sources above
- Ad buying

## Success metrics
Targets are proposed (`unverified`) until confirmed.

| Metric | Target | Instrument | Owner |
|---|---|---|---|
| Weeks with at least one published item per active product | TBD after a baseline | local DB | Founder |

## Publishing in v1 (added 2026-12-23)
- Closing a post saves it in Drafts, with Undo. There is no Save draft button, except when the product has no channel yet
- One preview is shown at a time. The character count of each channel, next to Caption, switches it
- Threads: 500 counted as UTF-8 bytes, 5 links counting repeats, JPG and PNG only, up to 8 MB. X 280, LinkedIn 3000, Instagram and TikTok 2200 characters
- Post now waits 10 seconds with Undo. If the window closes first, nothing is sent and the post stays in Drafts
- Queue shows free times for the next 7 days. A time with a post on any channel is taken
- Failed posts come first in Queue, with the reason and Retry. Posts made in Buffer itself are retried and removed there
- Buffer is checked when a screen opens, at most once an hour, and on Refresh. No polling

## Growth overview (added 2026-12-17)
Opens from the Growth row itself. Question it answers: **what should I post more of, and when?**
- [ ] Views, posts, views per post and followers gained, each with a trend
- [ ] Views per day, and views by channel
- [ ] Formats ranked by average views per post
- [ ] Best time to post: average views by day and hour
- [ ] Only metrics Buffer returns for the channel are shown. Buffer's docs do not list views for Threads or any follower count (read 2026-12-17), so those may be replaced by reactions and replies

## v1 (2026-12-23)
Growth overview:
- Followers gained has no source, so it says "Not connected". Views Buffer has not reported show as a dash, never zero
- A format or a time is only called good with at least 5 posts behind it
- The first views known for a post count on the day it went out; later ones on the day Buffer reported them
- Best times use each channel's own timezone
- Best posts sits below the charts
