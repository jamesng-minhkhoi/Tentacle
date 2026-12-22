# Development: requirements

Phase: **Later**
Scope: **per product.** Lives inside a product; its data and settings belong to that product.

## Problem
I switch between repos, PRs and agent sessions to know where each product's code stands. (`attributed`: founder, Dec 2026)

## Requirements

### R1
When I pick up a product, I want to see its code status, so I can continue without reconstructing context.

- [ ] Shows branch, uncommitted changes, open PRs and last deploy per product
- [ ] An agent task can be started against a product's folder

## Non-goals
- An IDE or code editor

## Success metrics
Targets are proposed (`unverified`) until confirmed.

| Metric | Target | Instrument | Owner |
|---|---|---|---|
| Products with status visible without opening a terminal | All registered repos | manual check | Founder |

## Overview charts (added 2026-12-17, phase Later)
Question the page answers: **am I shipping?**
- [ ] Releases, PRs merged, open issues, build pass rate
- [ ] PRs merged per week, what shipped, and the split between features, fixes and chores
