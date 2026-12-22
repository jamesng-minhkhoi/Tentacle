# Development: requirements

Phase: **Now** (the overview; starting agent tasks is Later)
Scope: **per product.** Lives inside a product; its data and settings belong to that product.

## Problem
I switch between repos, PRs and agent sessions to know where each product's code stands. (`attributed`: founder, Dec 2026)

## Requirements

### R1
When I pick up a product, I want to see its code status, so I can continue without reconstructing context.

- [x] Shows the main branch and open PRs per product
- [ ] Shows uncommitted changes and last deploy (Later)
- [ ] An agent task can be started against a product's folder

## Non-goals
- An IDE or code editor

## Success metrics
Targets are proposed (`unverified`) until confirmed.

| Metric | Target | Instrument | Owner |
|---|---|---|---|
| Products with status visible without opening a terminal | All registered repos | manual check | Founder |

## Overview charts (added 2026-12-17, built 2026-12-23)
Question the page answers: **am I shipping?**
- [x] Releases, PRs merged, open issues, build pass rate
- [x] Checks GitHub refused to start are left out of the pass rate and named on screen
- [x] PRs merged per week, what shipped, and the split between features, fixes and chores
