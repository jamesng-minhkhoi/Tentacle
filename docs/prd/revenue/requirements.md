# Revenue: requirements

Phase: **Now** for revenue from RevenueCat and Polar (decided 2026-12-23). Costs are **Later**
Scope: **per product.** Lives inside a product; its data and settings belong to that product.

## Problem
I can't answer what each product earns and costs without opening several dashboards. (`attributed`: founder, Dec 2026)

## Requirements

### R1
When I review a product, I want its revenue and costs side by side, so I can decide where to put time.

- [x] Shows this product's MRR and one-time sales
- [ ] Shows its costs
- [x] Amounts show their currency
- [x] A failed sync shows the last good numbers marked as stale, never zero

### R2
When I sell a product in the app stores and through my own Polar checkout, I want one total, so I don't add it up myself.

- [x] One Polar token in the shared Settings, read-only. Each product picks which Polar products are its own, and a Polar product belongs to one product
- [x] Revenue, MRR, paying subscribers and churn add up both stores, on Revenue, Home and the product's overview
- [x] If one store didn't send a number, the total is unknown, never quietly too small
- [x] A product that only has one-time sales shows sales, average sale and checkouts instead of MRR and churn

## Non-goals
- Selling, refunding or changing prices from Tentacle: it only reads
- Invoicing, tax or bookkeeping

## Success metrics
Targets are proposed (`unverified`) until confirmed.

| Metric | Target | Instrument | Owner |
|---|---|---|---|
| Difference from provider dashboards | 0 for a closed month | manual reconciliation | Founder |

## Overview charts (added 2026-12-17, built 2026-12-23)
Question the page answers: **is revenue going up, and why?**
Changed 2026-12-23 to one total from every store:
- [x] Revenue this month against the same days last month, MRR, paying subscribers, churn
- [x] Revenue per month (subscriptions and one-time), where it came from, what changed in MRR, best sellers
