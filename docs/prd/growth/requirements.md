# Growth: requirements

Phase: **Now** (Search and [local Autopilot simulation](workflows/requirements.md))
Scope: **per product.** Lives inside a product; its data and settings belong to that product.

How people find a product. Writing and publishing posts is its own module since 2026-12-23: [Socials](../socials/requirements.md).

## Problem
Search and store numbers for each product sit in several consoles, and nothing says what to fix first. (`attributed`: founder, Dec 2026)

## Requirements

### R1: Search (Now: built 2026-12-23, not yet tried with real accounts)
When I want more people to find a product, I want its Google, app store and AI-answer numbers in one place with a short list of what to fix, so I don't export files and compare them by hand.

- [x] Shows clicks from Google, store installs, store rating and whether the website is up
- [x] "Fix next" lists the few changes with the most to gain, each with its reason and source
- [x] Every fix opens as a draft with before and after. Website changes are prepared in the site's folder on this Mac; store text is ready to copy. Nothing goes live without my approval
- [x] Checks whether AI crawlers can read the site, whether pages answer a question first, and whether `llms.txt` claims something the product doesn't do
- [x] Shows the App Store name, description and first screenshots for each of the product's languages, flagging what is still in English (and "Not known" when a page can't be read)
- [x] A source that isn't connected says so, and never shows zero
- [ ] Google Play rating and reviews (Later). The store rating is the App Store one, from the US

Sources, all read-only: Google Search Console, App Store Connect, Google Play Console, Cloudflare and Vercel. How often each is read: [performance requirements](../performance.md). AI answers have no official numbers, so Tentacle checks the site and doesn't estimate mentions.

### R2: Growth without posts (Now, built 2026-12-23)
- [x] Growth is a folder in the sidebar, after Socials, and holds Search. It has no overview, so its name only opens and closes it
- [x] It shows when Website or Mobile app is on, whether or not Socials is

## Non-goals
- Autopilot UI, real providers and publication
- A separate analytics product: Search is limited to the sources above
- Ad buying

## Success metrics
None set yet.
