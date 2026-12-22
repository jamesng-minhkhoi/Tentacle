# Revenue: requirements

Phase: **Now** for revenue from RevenueCat (decided 2026-12-23). Costs and one-off sales are **Later**
Scope: **per product.** Lives inside a product; its data and settings belong to that product.

## Problem
I can't answer what each product earns and costs without opening several dashboards. (`attributed`: founder, Dec 2026)

## Requirements

### R1
When I review a product, I want its revenue and costs side by side, so I can decide where to put time.

- [ ] Shows this product's MRR, one-off sales and costs
- [x] Amounts show their currency
- [x] A failed sync shows the last good numbers marked as stale, never zero

## Non-goals
- Invoicing, tax or bookkeeping

## Success metrics
Targets are proposed (`unverified`) until confirmed.

| Metric | Target | Instrument | Owner |
|---|---|---|---|
| Difference from provider dashboards | 0 for a closed month | manual reconciliation | Founder |

## Overview charts (added 2026-12-17, built 2026-12-23)
Question the page answers: **is revenue going up, and why?**
- [x] MRR, paying users, average per user, churn
- [x] MRR over time, what changed this month (new, upgrades, churned), MRR by plan
