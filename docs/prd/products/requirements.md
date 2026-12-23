# Products: requirements

Phase: **Now** (register a product and its overview)

## Problem
Every other area is scoped by product, so Tentacle needs to know what my products are and where they live. (`attributed`: founder, Dec 2026)

## Requirements

### R1
When I start or adopt a product, I want to register it, so I can see and automate it in Tentacle.

- [ ] A product can be added with a name and a local folder path; repo URL and site URL are optional
- [ ] A path that does not exist is rejected with a message naming the path
- [ ] Removing a product never deletes or changes files in its folder

### R2
When I focus on one product, I want to filter Tentacle to it, so I can ignore the others.

- [x] The product is the top level of navigation; its modules appear inside it. Its own Settings open from a button on its overview ([rules](../settings/requirements.md#r7-where-a-products-settings-open-now))
- [x] Each product chooses which modules it shows ([rules](../settings/requirements.md#r4-modules-per-product-now))
- [x] Turning a module off hides it and keeps its data
- [x] Each product has its own icon in the sidebar, which I can change ([rules](../settings/requirements.md#r6-an-icon-for-each-product-now))
- [ ] Home is the only view that combines all products

### R3
When I open a product, I want an overview of it, so I can see what's going on without clicking through its areas. (Now)

- [ ] Selecting a product opens its overview
- [ ] Shows counts for needs you, drafts, scheduled and published this week
- [ ] Lists what needs me, what goes out next and recent activity, each linking to the item
- [ ] Only shows data from modules that are built and turned on for the product

## Non-goals
- Auto-discovering projects on disk: registry is manual

## Success metrics
Targets are proposed (`unverified`) until confirmed.

| Metric | Target | Instrument | Owner |
|---|---|---|---|
| Active products registered | All actively worked products within week 1 of use | local DB count | Founder |

## Overview charts (added 2026-12-17)
Question the page answers: **is posting turning into paying users?**
- [ ] MRR, views, signups and paying users, each with a trend
- [ ] Funnel: views → profile visits → site visits → signups → paying, with the conversion at each step
- [ ] Signups per day, marking the days a post took off
- [ ] The next posts going out
- [ ] A chart is shown only once its data source exists. MRR and paying users wait for Revenue; signups and site visits wait for product analytics

## v1 (2026-12-23)
- New product is in the sidebar. I enter a folder inside my home folder; Tentacle reads `package.json`, `README.md` and `.git/config` and fills in name, site and repo for me to check. It runs nothing in the folder
- One folder belongs to one product. Tokens in a repo address are dropped
- A new product starts with Socials and Revenue on, Website if it has a site, Mobile app if its folder holds an Expo or Flutter app, and Development if it has a repo
- Rename and Remove are in the product's Settings, both with Undo. Renaming keeps the address. Removing leaves posts that are already in Buffer
- Counts, "needs me" and recent activity (R3) wait; the overview shows the charts and what goes out next
- Development and Revenue only say they are not connected yet
