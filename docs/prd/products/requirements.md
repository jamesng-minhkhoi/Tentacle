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

- [ ] The product is the top level of navigation; areas (Growth, Development, Revenue) appear inside it
- [ ] Each product chooses which areas it shows
- [ ] Turning an area off hides it and keeps its data
- [ ] Home is the only view that combines all products

### R3
When I open a product, I want an overview of it, so I can see what's going on without clicking through its areas. (Now)

- [ ] Selecting a product opens its overview
- [ ] Shows counts for needs you, drafts, scheduled and published this week
- [ ] Lists what needs me, what goes out next and recent activity, each linking to the item
- [ ] Only shows data from areas that are built and turned on for the product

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
